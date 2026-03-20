const axios = require('axios');
const fs = require('fs');
const config = require('../../config');
const logger = require('../../utils/logger');
const retry = require('../../utils/retry');

const LINKEDIN_API_BASE = 'https://api.linkedin.com/v2';

class LinkedInPublisher {
  constructor() {
    this.accessToken = config.linkedin.accessToken;
    this.personUrn = null;
  }

  _headers() {
    return {
      Authorization: `Bearer ${this.accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    };
  }

  async _getPersonUrn() {
    if (this.personUrn) return this.personUrn;

    const response = await axios.get(`${LINKEDIN_API_BASE}/userinfo`, {
      headers: this._headers(),
    });

    this.personUrn = `urn:li:person:${response.data.sub}`;
    logger.info(`LinkedIn person URN: ${this.personUrn}`);
    return this.personUrn;
  }

  async _registerImageUpload() {
    const personUrn = await this._getPersonUrn();

    const response = await axios.post(
      `${LINKEDIN_API_BASE}/assets?action=registerUpload`,
      {
        registerUploadRequest: {
          recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
          owner: personUrn,
          serviceRelationships: [
            {
              relationshipType: 'OWNER',
              identifier: 'urn:li:userGeneratedContent',
            },
          ],
        },
      },
      { headers: this._headers() }
    );

    const uploadUrl = response.data.value.uploadMechanism[
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
    ].uploadUrl;

    const asset = response.data.value.asset;

    return { uploadUrl, asset };
  }

  async _uploadImage(imagePath) {
    try {
      const { uploadUrl, asset } = await this._registerImageUpload();

      const imageData = fs.readFileSync(imagePath);

      await axios.put(uploadUrl, imageData, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/octet-stream',
        },
        maxContentLength: 10 * 1024 * 1024,
      });

      logger.info(`Image uploaded to LinkedIn: ${asset}`);
      return asset;
    } catch (err) {
      logger.error(`Failed to upload image to LinkedIn: ${err.message}`);
      return null;
    }
  }

  async _registerDocumentUpload() {
    const personUrn = await this._getPersonUrn();

    const response = await axios.post(
      `${LINKEDIN_API_BASE}/assets?action=registerUpload`,
      {
        registerUploadRequest: {
          recipes: ['urn:li:digitalmediaRecipe:feedshare-document'],
          owner: personUrn,
          serviceRelationships: [
            {
              relationshipType: 'OWNER',
              identifier: 'urn:li:userGeneratedContent',
            },
          ],
        },
      },
      { headers: this._headers() }
    );

    const uploadUrl = response.data.value.uploadMechanism[
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
    ].uploadUrl;

    const asset = response.data.value.asset;

    return { uploadUrl, asset };
  }

  async _uploadDocument(pdfPath) {
    try {
      const { uploadUrl, asset } = await this._registerDocumentUpload();

      const docData = fs.readFileSync(pdfPath);

      await axios.put(uploadUrl, docData, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/octet-stream',
        },
        maxContentLength: 50 * 1024 * 1024,
      });

      logger.info(`Document uploaded to LinkedIn: ${asset}`);
      return asset;
    } catch (err) {
      logger.error(`Failed to upload document to LinkedIn: ${err.message}`);
      return null;
    }
  }

  _buildSharePayload(text, imageAsset, documentAsset) {
    const payload = {
      author: this.personUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text },
          shareMediaCategory: 'NONE',
        },
      },
      visibility: {
        'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC',
      },
    };

    if (imageAsset) {
      payload.specificContent['com.linkedin.ugc.ShareContent'].shareMediaCategory = 'IMAGE';
      payload.specificContent['com.linkedin.ugc.ShareContent'].media = [
        {
          status: 'READY',
          media: imageAsset,
        },
      ];
    } else if (documentAsset) {
      payload.specificContent['com.linkedin.ugc.ShareContent'].shareMediaCategory = 'ARTICLE';
      payload.specificContent['com.linkedin.ugc.ShareContent'].media = [
        {
          status: 'READY',
          media: documentAsset,
        },
      ];
    }

    return payload;
  }

  async publish(postText, media = {}) {
    if (!this.accessToken) {
      logger.error('LinkedIn access token not configured. Set LINKEDIN_ACCESS_TOKEN in .env');
      throw new Error('LinkedIn access token not configured');
    }

    await this._getPersonUrn();

    let imageAsset = null;
    let documentAsset = null;

    // Upload media if available
    if (media.imagePath) {
      imageAsset = await this._uploadImage(media.imagePath);
    }
    if (media.pdfPath && !imageAsset) {
      documentAsset = await this._uploadDocument(media.pdfPath);
    }

    const payload = this._buildSharePayload(postText, imageAsset, documentAsset);

    const response = await retry(
      () => axios.post(`${LINKEDIN_API_BASE}/ugcPosts`, payload, {
        headers: this._headers(),
      }),
      { maxAttempts: 3, delayMs: 5000, label: 'LinkedIn post' }
    );

    const postId = response.data.id;
    logger.info(`Successfully posted to LinkedIn! Post ID: ${postId}`);
    return postId;
  }
}

module.exports = new LinkedInPublisher();
