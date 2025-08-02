const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();
const Ticket = require('./models/Ticket');
const Category = require('./models/Category');
const User = require('./models/User');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI);

async function seedTickets() {
  try {
    console.log('Seeding tickets...');

    // Get users
    const admin = await User.findOne({ role: 'admin' });
    const agent = await User.findOne({ role: 'support_agent' });
    const endUser = await User.findOne({ role: 'end_user' }) || await User.create({
      name: 'End User',
      email: 'user@quickdesk.com',
      password: 'user123',
      role: 'end_user',
      isActive: true
    });

    // Get categories
    const categories = await Category.find({});
    if (categories.length === 0) throw new Error('No categories found. Seed categories first.');

    // Remove existing tickets
    await Ticket.deleteMany({});

    // Create tickets
    const tickets = [
      {
        title: 'Cannot login to account',
        description: 'I am unable to login with my credentials.',
        status: 'open',
        priority: 'high',
        category: categories[0]._id,
        createdBy: endUser._id,
        assignedTo: agent._id,
        tags: ['login', 'account']
      },
      {
        title: 'Feature request: Dark mode',
        description: 'Please add a dark mode to the dashboard.',
        status: 'open',
        priority: 'medium',
        category: categories[2]._id,
        createdBy: endUser._id,
        tags: ['feature', 'ui']
      },
      {
        title: 'Bug: Error on ticket creation',
        description: 'Getting a 500 error when creating a ticket.',
        status: 'in_progress',
        priority: 'urgent',
        category: categories[1]._id,
        createdBy: endUser._id,
        assignedTo: agent._id,
        tags: ['bug', 'ticket']
      }
    ];

    const created = await Ticket.insertMany(tickets);
    console.log(`Created ${created.length} tickets.`);
    process.exit(0);
  } catch (error) {
    console.error('Error seeding tickets:', error);
    process.exit(1);
  }
}

seedTickets();
