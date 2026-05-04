const express = require('express');
const router = express.Router();
const {
  createRecord,
  getMyRecords,
  deleteRecord,
  getRecordsByPatient,
  getAllRecords,
  getRecordById,
  updateRecord
} = require('../controllers/medicalRecordController');
const { protect, authorize } = require('../middleware/authMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for memory storage
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|pdf/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);

    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Images and PDFs only!'));
    }
  },
});

router.post('/', protect, authorize('patient', 'doctor'), upload.single('file'), createRecord);
router.get('/my-records', protect, authorize('patient'), getMyRecords);
router.get('/patient/:patientId', protect, authorize('doctor', 'admin'), getRecordsByPatient);

// Admin view all records
router.get('/', protect, authorize('admin'), getAllRecords);

// View single record
router.get('/:id', protect, authorize('admin', 'doctor', 'patient'), getRecordById);

// Update and Delete
router.put('/:id', protect, authorize('admin', 'doctor', 'patient'), updateRecord);
router.delete('/:id', protect, authorize('admin', 'doctor', 'patient'), deleteRecord);

module.exports = router;
