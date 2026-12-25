import fetch from 'node-fetch';
import fs from 'fs';

const X_MEDIA_URL = 'https://api.x.com/2/media/upload';

export async function uploadMediaX(accessToken: string, filePath: string): Promise<string> {
  const res = await fetch(X_MEDIA_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      media: fs.readFileSync(filePath).toString('base64'),
      media_category: 'tweet_image',
    }),
  });

  if (res.status === 403) {
    throw new Error(
      `X refused the image (403). Disconnect and reconnect X in the Accounts tab to allow images, or remove the image from this draft. ${await res.text()}`
    );
  }
  if (!res.ok) {
    throw new Error(`X image upload failed (${res.status}): ${await res.text()}`);
  }

  const data = (await res.json()) as { data?: { id?: string } };
  if (!data.data?.id) throw new Error('X image upload returned no media id');
  return data.data.id;
}

interface LinkedInUploadResponse {
  value: {
    uploadMechanism: {
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest': {
        uploadUrl: string;
        mediaArtifact: string;
      };
    };
    asset: string;
  };
}

export async function uploadMediaLinkedIn(accessToken: string, personId: string, filePath: string): Promise<string> {
  const registerRes = await fetch('https://api.linkedin.com/v2/assets?action=registerUpload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      registerUploadRequest: {
        recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
        owner: `urn:li:person:${personId}`,
        serviceRelationships: [
          {
            relationshipType: 'OWNER',
            identifier: 'urn:li:userGeneratedContent',
          },
        ],
      },
    }),
  });

  if (!registerRes.ok) {
    throw new Error(`LinkedIn asset register failed (${registerRes.status}): ${await registerRes.text()}`);
  }

  const registerData = (await registerRes.json()) as LinkedInUploadResponse;
  const uploadUrl = registerData.value.uploadMechanism['com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'].uploadUrl;
  const assetUrn = registerData.value.asset;

  const fileData = fs.readFileSync(filePath);
  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/octet-stream',
    },
    body: fileData,
  });

  if (!uploadRes.ok) {
    throw new Error(`LinkedIn media upload failed (${uploadRes.status}): ${await uploadRes.text()}`);
  }

  return assetUrn;
}
