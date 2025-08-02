const express = require('express');
const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const Category = require('../models/Category');
const { auth, requireEndUser, requireSupportAgent } = require('../middleware/auth');

const router = express.Router();

// Get all tickets (with role-based filtering)
router.get('/', auth, async (req, res) => {
  try {
    const { status, priority, category, assignedTo, search, page = 1, limit = 10 } = req.query;
    const query = {};

    // Role-based filtering
    if (req.user.role === 'end_user') {
      query.createdBy = req.user._id;
    } else if (req.user.role === 'support_agent') {
      if (assignedTo === 'me') {
        query.assignedTo = req.user._id;
      } else if (assignedTo === 'unassigned') {
        query.assignedTo = null;
      }
    }

    // Apply filters
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (category) query.category = category;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (page - 1) * limit;
    
    const tickets = await Ticket.find(query)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('category', 'name color')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Ticket.countDocuments(query);

    res.json({
      tickets,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get single ticket
router.get('/:id', auth, async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('category', 'name color');

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    // Check access permissions
    if (req.user.role === 'end_user' && ticket.createdBy._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get comments
    const comments = await Comment.find({ ticket: ticket._id })
      .populate('author', 'name email')
      .sort({ createdAt: 1 });

    res.json({ ticket, comments });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Create ticket
router.post('/', auth, requireEndUser, async (req, res) => {
  try {
    const { title, description, priority, category, tags } = req.body;

    const ticket = new Ticket({
      title,
      description,
      priority,
      category,
      tags,
      createdBy: req.user._id
    });

    await ticket.save();

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email')
      .populate('category', 'name color');

    res.status(201).json({ message: 'Ticket created successfully', ticket: populatedTicket });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Update ticket status
router.patch('/:id/status', auth, requireSupportAgent, async (req, res) => {
  try {
    const { status } = req.body;
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    ticket.status = status;

    // Set timestamps based on status
    if (status === 'resolved') {
      ticket.resolvedAt = new Date();
    } else if (status === 'closed') {
      ticket.closedAt = new Date();
    }

    await ticket.save();

    const updatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('category', 'name color');

    res.json({ message: 'Ticket status updated', ticket: updatedTicket });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Assign ticket
router.patch('/:id/assign', auth, requireSupportAgent, async (req, res) => {
  try {
    const { assignedTo } = req.body;
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    ticket.assignedTo = assignedTo;
    ticket.assignedAt = new Date();

    await ticket.save();

    const updatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('category', 'name color');

    res.json({ message: 'Ticket assigned successfully', ticket: updatedTicket });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Add comment
router.post('/:id/comments', auth, async (req, res) => {
  try {
    const { content, isInternal } = req.body;
    const ticket = await Ticket.findById(req.params.id);

    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    // Check access permissions for internal comments
    if (isInternal && req.user.role === 'end_user') {
      return res.status(403).json({ message: 'Only support agents can add internal comments' });
    }

    const comment = new Comment({
      ticket: ticket._id,
      author: req.user._id,
      content,
      isInternal: isInternal || false
    });

    await comment.save();

    const populatedComment = await Comment.findById(comment._id)
      .populate('author', 'name email');

    res.status(201).json({ message: 'Comment added successfully', comment: populatedComment });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// Get ticket statistics
router.get('/stats/overview', auth, async (req, res) => {
  try {
    const query = {};
    
    // Role-based filtering
    if (req.user.role === 'end_user') {
      query.createdBy = req.user._id;
    } else if (req.user.role === 'support_agent') {
      query.assignedTo = req.user._id;
    }

    const stats = await Ticket.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const statusCounts = {
      open: 0,
      in_progress: 0,
      resolved: 0,
      closed: 0
    };

    stats.forEach(stat => {
      statusCounts[stat._id] = stat.count;
    });

    res.json({ stats: statusCounts });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router; 