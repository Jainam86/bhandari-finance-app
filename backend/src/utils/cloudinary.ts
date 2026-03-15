// Uses the Cloudinary Node SDK to generate signed urls for client side uploads

// import { v2 as cloudinary } from 'cloudinary';

/*
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});
*/

export const generateUploadSignature = () => {
  // const timestamp = Math.round((new Date()).getTime() / 1000);
  // const signature = cloudinary.utils.api_sign_request({
  //   timestamp,
  //   folder: 'bhandari_finance'
  // }, process.env.CLOUDINARY_API_SECRET!);

  // return { timestamp, signature };
  return { success: true, message: "Placeholder for Cloudinary signature generation" };
}
