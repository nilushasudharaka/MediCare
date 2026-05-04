const cloudinary = require('./utils/cloudinary');
const fs = require('fs');

async function testUpload() {
  try {
    console.log('Testing Cloudinary upload...');
    const result = await cloudinary.uploader.upload('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==', {
      folder: "test",
    });
    console.log('Success:', result.secure_url);
  } catch (error) {
    console.error('Cloudinary Error:', error);
  }
}

testUpload();
