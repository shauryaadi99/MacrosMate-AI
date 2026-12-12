import mongoose from 'mongoose';

const apiCredentialSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ['gemini', 'groq'],
      required: true,
    },
    encryptedKey: {
      type: String,
      required: true,
      select: false,
    },
    iv: {
      type: String,
      required: true,
      select: false,
    },
    authTag: {
      type: String,
      required: true,
      select: false,
    },
    keyLast4: {
      type: String,
      required: true,
      maxlength: 4,
    },
    status: {
      type: String,
      enum: ['untested', 'connected', 'invalid', 'rate_limited'],
      default: 'untested',
    },
    lastTestedAt: {
      type: Date,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'ApiCredentials',
  }
);

apiCredentialSchema.index({ userId: 1, provider: 1 }, { unique: true });

export const ApiCredential =
  mongoose.models.ApiCredential || mongoose.model('ApiCredential', apiCredentialSchema);
