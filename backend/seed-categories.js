const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();
const Category = require('./models/Category');
const User = require('./models/User');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI);

const defaultCategories = [
  {
    name: 'Technical Support',
    description: 'Technical issues and support requests',
    color: '#3B82F6',
    isActive: true
  },
  {
    name: 'Bug Report',
    description: 'Software bugs and issues',
    color: '#EF4444',
    isActive: true
  },
  {
    name: 'Feature Request',
    description: 'New feature suggestions and requests',
    color: '#10B981',
    isActive: true
  },
  {
    name: 'General Inquiry',
    description: 'General questions and inquiries',
    color: '#F59E0B',
    isActive: true
  },
  {
    name: 'Account Issues',
    description: 'Account-related problems',
    color: '#8B5CF6',
    isActive: true
  }
];

async function seedCategories() {
  try {
    console.log('Starting to seed categories...');


    // Find or create an admin user
    let adminUser = await User.findOne({ role: 'admin' });
    if (!adminUser) {
      console.log('No admin user found, creating one...');
      adminUser = await User.create({
        name: 'System Admin',
        email: 'admin@quickdesk.com',
        password: 'admin123',
        role: 'admin',
        department: 'IT',
        isActive: true
      });
      console.log('Created admin user:', adminUser.email);
    } else {
      console.log('Using existing admin user:', adminUser.email);
    }


    // Find or create support agent users
    const agentUsersData = [
      {
        name: 'Support Agent',
        email: 'agent@quickdesk.com',
        password: 'agent123',
        role: 'support_agent',
        department: 'Support',
        isActive: true
      },
      {
        name: 'Support Agent Two',
        email: 'agent2@quickdesk.com',
        password: 'agent123',
        role: 'support_agent',
        department: 'Support',
        isActive: true
      },
      {
        name: 'Support Agent Three',
        email: 'agent3@quickdesk.com',
        password: 'agent123',
        role: 'support_agent',
        department: 'Support',
        isActive: true
      }
    ];

    for (const agentData of agentUsersData) {
      let agent = await User.findOne({ email: agentData.email });
      if (!agent) {
        agent = await User.create(agentData);
        console.log('Created support agent:', agent.email);
      } else {
        console.log('Using existing support agent:', agent.email);
      }
    }

    // Clear existing categories
    await Category.deleteMany({});
    console.log('Cleared existing categories');

    // Add createdBy field to each category
    const categoriesWithCreator = defaultCategories.map(category => ({
      ...category,
      createdBy: adminUser._id
    }));

    // Insert default categories
    const createdCategories = await Category.insertMany(categoriesWithCreator);
    console.log(`Created ${createdCategories.length} categories:`);

    createdCategories.forEach(cat => {
      console.log(`- ${cat.name} (${cat.color})`);
    });

    console.log('Categories seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding categories:', error);
    process.exit(1);
  }
}

seedCategories(); 