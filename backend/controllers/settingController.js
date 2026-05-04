const GlobalSetting = require('../models/GlobalSetting');

// @desc    Get global settings
// @route   GET /api/settings
// @access  Public
exports.getSettings = async (req, res) => {
  try {
    let settings = await GlobalSetting.findOne();
    
    // Create default if doesn't exist
    if (!settings) {
      settings = await GlobalSetting.create({
        allowAnytimeBooking: false,
        minBookingDays: 3
      });
    }
    
    res.json(settings);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// @desc    Update global settings
// @route   PUT /api/settings
// @access  Admin
exports.updateSettings = async (req, res) => {
  try {
    const { allowAnytimeBooking, minBookingDays } = req.body;
    
    let settings = await GlobalSetting.findOne();
    
    if (!settings) {
      settings = new GlobalSetting();
    }
    
    settings.allowAnytimeBooking = allowAnytimeBooking !== undefined ? allowAnytimeBooking : settings.allowAnytimeBooking;
    settings.minBookingDays = minBookingDays !== undefined ? minBookingDays : settings.minBookingDays;
    settings.updatedBy = req.user._id;
    
    await settings.save();
    
    res.json(settings);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};
