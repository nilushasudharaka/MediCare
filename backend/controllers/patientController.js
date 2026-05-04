const Patient = require('../models/Patient');
const Appointment = require('../models/Appointment');
const Billing = require('../models/Billing');
const cloudinary = require('../utils/cloudinary');
const { Readable } = require('stream');

exports.createPatientProfile = async (req, res) => {
  try {
    const existing = await Patient.findOne({ userId: req.user._id });
    if (existing) {
      return res.status(400).json({ message: 'Patient profile already exists' });
    }

    let profilePhotoUrl = null;
    if (req.file) {
      const uploadToCloudinary = () => {
        return new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: "medicare/patients", resource_type: "image" },
            (error, result) => {
              if (result) resolve(result);
              else reject(error);
            }
          );
          Readable.from(req.file.buffer).pipe(stream);
        });
      };
      const result = await uploadToCloudinary();
      profilePhotoUrl = result.secure_url;
    }

    const patient = await Patient.create({
      userId: req.user._id,
      dateOfBirth: req.body.dateOfBirth,
      gender: req.body.gender,
      bloodGroup: req.body.bloodGroup || '',
      address: req.body.address || '',
      emergencyContact: req.body.emergencyContact ? JSON.parse(req.body.emergencyContact) : {},
      profilePhoto: profilePhotoUrl,
      isActive: true,
    });

    res.status(201).json(patient);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getPatientProfile = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id }).populate('userId', 'name email');
    if (!patient) {
      return res.status(404).json({ message: 'Profile not found' });
    }
    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updatePatientProfile = async (req, res) => {
  try {
    const patient = await Patient.findOne({ userId: req.user._id });
    if (!patient) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    const { bloodGroup, address, emergencyContact } = req.body;
    if (bloodGroup) patient.bloodGroup = bloodGroup;
    if (address) patient.address = address;
    if (emergencyContact) patient.emergencyContact = JSON.parse(emergencyContact);
    if (req.file) {
      console.log('Uploading file to Cloudinary...', req.file.mimetype, req.file.size);
      const uploadToCloudinary = () => {
        return new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: "medicare/patients", resource_type: "image" },
            (error, result) => {
              if (error) {
                console.error('Cloudinary Upload Error:', error);
                reject(error);
              } else {
                resolve(result);
              }
            }
          );
          Readable.from(req.file.buffer).pipe(stream);
        });
      };
      const result = await uploadToCloudinary();
      console.log('Cloudinary Result:', result.secure_url);
      patient.profilePhoto = result.secure_url;
    }

    await patient.save();
    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllPatients = async (req, res) => {
  try {
    const patients = await Patient.find({ isActive: true })
      .populate('userId', 'name email phone profilePhoto')
      .sort({ createdAt: -1 });
    res.json(patients);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getPatientById = async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id)
      .populate('userId', 'name email phone profilePhoto');
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }
    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.deletePatient = async (req, res) => {
  try {
    const patientId = req.params.id; // this is Patient._id
    const patient = await Patient.findById(patientId);
    
    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    // Soft delete the patient
    patient.isActive = false;
    await patient.save();

    // CASCADING DELETES (Phase 1.5 Fix)
    // 1. Cancel all Pending/Confirmed appointments
    await Appointment.updateMany(
      { 
        patientId: patient.userId, // because Appointment references User._id
        status: { $in: ['Pending', 'Confirmed'] } 
      },
      { $set: { status: 'Cancelled' } }
    );

    // 2. Cancel all unpaid bills
    await Billing.updateMany(
      {
        patientId: patient.userId,
        status: 'Pending'
      },
      { $set: { status: 'Cancelled' } }
    );

    res.json({ message: 'Patient soft-deleted and related records cancelled successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
