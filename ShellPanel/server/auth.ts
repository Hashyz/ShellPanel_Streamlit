import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcrypt';
import { ObjectId } from 'mongodb';
import { getUsersCollection, getWorkspacesCollection } from './mongodb';
import type { User, Workspace } from '@shared/schema';
import type { MongoUser } from './mongodb';

// Extend Express User type to include our user data
declare global {
  namespace Express {
    interface User extends Omit<User, 'password'> {
      workspaceId: string;
    }
  }
}

// Configure passport serialization
passport.serializeUser((user: Express.User, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id: string, done) => {
  try {
    const usersCollection = getUsersCollection();
    const user = await usersCollection.findOne({ _id: new ObjectId(id) });
    
    if (!user) {
      return done(null, false);
    }

    // Don't include password in deserialized user
    const { password, ...userWithoutPassword } = user;
    done(null, {
      ...userWithoutPassword,
      id: user._id.toString(),
    } as Express.User);
  } catch (error) {
    done(error);
  }
});

// Configure local strategy
passport.use(new LocalStrategy(
  {
    usernameField: 'email',
    passwordField: 'password'
  },
  async (email, password, done) => {
    try {
      const usersCollection = getUsersCollection();
      const user = await usersCollection.findOne({ email: email.toLowerCase() });

      if (!user) {
        return done(null, false, { message: 'Invalid email or password' });
      }

      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return done(null, false, { message: 'Invalid email or password' });
      }

      // Check trial expiry and auto-downgrade if needed
      const workspacesCollection = getWorkspacesCollection();
      const workspace = await workspacesCollection.findOne({ _id: new ObjectId(user.workspaceId) });
      
      if (workspace && workspace.subscriptionStatus === 'trial' && workspace.trialEndDate) {
        const now = new Date();
        if (now > workspace.trialEndDate) {
          // Trial has expired, downgrade to free plan
          await workspacesCollection.updateOne(
            { _id: new ObjectId(user.workspaceId) },
            { 
              $set: { 
                subscriptionStatus: 'free',
                subscriptionPlan: {
                  name: 'Free',
                  maxServers: 2,
                  maxUsers: 1,
                  features: [],
                },
                updatedAt: new Date(),
              } 
            }
          );
          
          await usersCollection.updateOne(
            { _id: user._id },
            { 
              $set: { 
                subscriptionStatus: 'free',
                subscriptionPlan: {
                  name: 'Free',
                  maxServers: 2,
                  maxUsers: 1,
                  features: [],
                },
              } 
            }
          );
        }
      }
      
      // Update last login
      await usersCollection.updateOne(
        { _id: user._id },
        { $set: { lastLogin: new Date() } }
      );

      // Don't include password in authenticated user
      const { password: _, ...userWithoutPassword } = user;
      done(null, {
        ...userWithoutPassword,
        id: user._id.toString(),
      } as Express.User);
    } catch (error) {
      done(error);
    }
  }
));

export async function createUser(
  email: string,
  password: string,
  name: string
): Promise<{ user: Omit<User, 'password'>; workspace: Workspace }> {
  const usersCollection = getUsersCollection();
  const workspacesCollection = getWorkspacesCollection();

  // Check if user already exists
  const existingUser = await usersCollection.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new Error('User with this email already exists');
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Create workspace first
  const trialEndDate = new Date();
  trialEndDate.setDate(trialEndDate.getDate() + 14); // 14-day trial

  const workspaceData = {
    name: `${name}'s Workspace`,
    ownerId: '', // Will be updated after user creation
    description: null,
    subscriptionStatus: 'trial' as const,
    subscriptionPlan: {
      name: 'Trial',
      maxServers: 5,
      maxUsers: 1,
      features: ['basic-features'],
    },
    members: [],
    settings: {
      allowedDomains: [],
      ssoEnabled: false,
      mfaRequired: false,
    },
    trialEndDate,
    trialExtended: false,
    usage: {
      serverCount: 0,
      commandCount: 0,
      commandCountToday: 0,
      userCount: 1,
      storageUsedBytes: 0,
      bandwidthUsedBytes: 0,
      automationTaskCount: 0,
      recordingCount: 0,
      logStreamCount: 0,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const workspaceResult = await workspacesCollection.insertOne(workspaceData);
  const workspaceId = workspaceResult.insertedId.toString();

  // Create user
  const userData: Omit<MongoUser, '_id'> = {
    email: email.toLowerCase(),
    password: hashedPassword,
    name,
    workspaceId,
    role: 'owner',
    subscriptionStatus: 'trial',
    subscriptionPlan: {
      name: 'Trial',
      maxServers: 5,
      maxUsers: 1,
      features: ['basic-features'],
    },
    lastLogin: new Date(),
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const userResult = await usersCollection.insertOne(userData);
  const userId = userResult.insertedId.toString();

  // Update workspace with owner ID and add owner as member
  await workspacesCollection.updateOne(
    { _id: workspaceResult.insertedId },
    {
      $set: {
        ownerId: userId,
        members: [{
          userId,
          role: 'owner' as const,
          addedAt: new Date(),
        }],
      },
    }
  );

  // Return user without password
  const { password: _, ...userWithoutPassword } = userData;
  return {
    user: {
      ...userWithoutPassword,
      id: userId,
    } as Omit<User, 'password'>,
    workspace: {
      ...workspaceData,
      id: workspaceId,
      ownerId: userId,
      members: [{
        userId,
        role: 'owner' as const,
        addedAt: new Date(),
      }],
    } as Workspace,
  };
}

export function ensureAuthenticated(req: any, res: any, next: any) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ error: 'Authentication required' });
}

export function ensureWorkspaceAccess(req: any, res: any, next: any) {
  if (!req.user || !req.user.workspaceId) {
    return res.status(403).json({ error: 'No workspace access' });
  }
  
  // Add workspaceId to request for easy access in routes
  req.workspaceId = req.user.workspaceId;
  next();
}

// Helper function to check trial status
export async function checkTrialStatus(workspaceId: string) {
  const workspacesCollection = getWorkspacesCollection();
  const workspace = await workspacesCollection.findOne({ _id: new ObjectId(workspaceId) });
  
  if (!workspace) {
    return { isOnTrial: false, daysRemaining: 0, hasExpired: false, canExtend: false };
  }
  
  if (workspace.subscriptionStatus !== 'trial') {
    return { isOnTrial: false, daysRemaining: 0, hasExpired: false, canExtend: false };
  }
  
  const now = new Date();
  const trialEndDate = workspace.trialEndDate;
  
  if (!trialEndDate) {
    return { isOnTrial: false, daysRemaining: 0, hasExpired: false, canExtend: false };
  }
  
  const msInDay = 24 * 60 * 60 * 1000;
  const daysRemaining = Math.max(0, Math.ceil((trialEndDate.getTime() - now.getTime()) / msInDay));
  const hasExpired = now > trialEndDate;
  
  return {
    isOnTrial: true,
    daysRemaining,
    hasExpired,
    canExtend: !workspace.trialExtended,
    trialEndDate,
  };
}

// Helper function to extend trial
export async function extendTrial(workspaceId: string) {
  const workspacesCollection = getWorkspacesCollection();
  const workspace = await workspacesCollection.findOne({ _id: new ObjectId(workspaceId) });
  
  if (!workspace || workspace.subscriptionStatus !== 'trial' || workspace.trialExtended) {
    return { success: false, message: 'Trial extension not available' };
  }
  
  const newTrialEndDate = workspace.trialEndDate ? new Date(workspace.trialEndDate) : new Date();
  newTrialEndDate.setDate(newTrialEndDate.getDate() + 7); // Add 7 days
  
  await workspacesCollection.updateOne(
    { _id: new ObjectId(workspaceId) },
    {
      $set: {
        trialEndDate: newTrialEndDate,
        trialExtended: true,
        updatedAt: new Date(),
      }
    }
  );
  
  return { success: true, newTrialEndDate, message: 'Trial extended by 7 days' };
}

export default passport;