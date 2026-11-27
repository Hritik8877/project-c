import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import multer from 'multer';
import { randomBytes } from 'node:crypto';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const profileImageStorage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'surya-education/profiles',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 400, height: 400, crop: 'fill', quality: 'auto' }],
  },
});

const studyMaterialStorage = new CloudinaryStorage({
  cloudinary,
  params: async (req, file) => {
    const ext = file.originalname.split('.').pop().toLowerCase();
    const resourceType = ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext) ? 'image' : 'raw';

    return {
      folder: 'surya-education/materials',
      resource_type: resourceType,
      ...(resourceType === 'raw'
        ? { public_id: `material_${randomBytes(12).toString('hex')}.${ext}` }
        : { use_filename: true, unique_filename: true }),
    };
  },
});

const noticeAttachmentStorage = new CloudinaryStorage({
  cloudinary,
  params: async () => ({
    folder: 'surya-education/notices',
    resource_type: 'raw',
    use_filename: true,
    unique_filename: true,
  }),
});

const fileFilter = (allowedTypes) => (req, file, cb) => {
  const ext = file.originalname.split('.').pop().toLowerCase();
  if (allowedTypes.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`File type .${ext} is not allowed. Allowed: ${allowedTypes.join(', ')}`), false);
  }
};

export const uploadProfileImage = multer({
  storage: profileImageStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: fileFilter(['jpg', 'jpeg', 'png', 'webp']),
}).single('profileImage');

export const uploadStudyMaterial = multer({
  storage: studyMaterialStorage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: fileFilter(['pdf', 'doc', 'docx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'gif', 'txt', 'xlsx', 'xls']),
}).single('file');

export const uploadNoticeAttachment = multer({
  storage: noticeAttachmentStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: fileFilter(['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png']),
}).single('attachment');

export const deleteFromCloudinary = async (publicId, resourceType = 'image') => {
  try {
    return await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (error) {
    console.error('Cloudinary delete error:', error);
    throw error;
  }
};

export { cloudinary };
