import { WeightLog } from '../models/WeightLog.model.js';
import { WaterLog } from '../models/WaterLog.model.js';
import { ActivityLog } from '../models/ActivityLog.model.js';
import { DailyGoal } from '../models/DailyGoal.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { toLocalDateKey } from '../utils/timezone.js';

async function syncUserLatestWeight(userId) {
  const latest = await WeightLog.findOne({ userId }).sort({ localDateKey: -1, date: -1 });
  if (latest) {
    await User.findByIdAndUpdate(userId, { currentWeightKg: latest.weightKg });
  }
}

export async function addWeightLog(userId, payload) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  const date = payload.date ? new Date(payload.date) : new Date();
  const localDateKey = toLocalDateKey(date, user.timezone);

  const entry = await WeightLog.create({
    userId: user._id,
    weightKg: payload.weightKg,
    date,
    localDateKey,
    note: payload.note || '',
  });

  await syncUserLatestWeight(user._id);
  return entry;
}

export async function listWeightLogs(userId, limit = 60) {
  const [user, logs] = await Promise.all([
    User.findById(userId),
    WeightLog.find({ userId }).sort({ localDateKey: -1, date: -1 }).limit(limit),
  ]);
  if (!user) throw new ApiError(404, 'User not found');

  return {
    logs,
    currentWeightKg: logs[0]?.weightKg ?? user.currentWeightKg ?? null,
    targetWeightKg: user.targetWeightKg ?? null,
  };
}

export async function updateWeightLog(userId, logId, payload) {
  const [user, log] = await Promise.all([
    User.findById(userId),
    WeightLog.findOne({ _id: logId, userId }),
  ]);
  if (!user) throw new ApiError(404, 'User not found');
  if (!log) throw new ApiError(404, 'Weight entry not found');

  if (payload.weightKg !== undefined) log.weightKg = payload.weightKg;
  if (payload.note !== undefined) log.note = payload.note;
  if (payload.date !== undefined) {
    const dt = new Date(payload.date);
    log.date = dt;
    log.localDateKey = toLocalDateKey(dt, user.timezone);
  }

  await log.save();
  await syncUserLatestWeight(user._id);
  return log;
}

export async function deleteWeightLog(userId, logId) {
  const deleted = await WeightLog.findOneAndDelete({ _id: logId, userId });
  if (!deleted) throw new ApiError(404, 'Weight entry not found');
  await syncUserLatestWeight(userId);
  return { deletedId: logId };
}

export async function addWaterLog(userId, payload) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  const date = payload.date ? new Date(payload.date) : new Date();
  const localDateKey = toLocalDateKey(date, user.timezone);

  return WaterLog.create({
    userId: user._id,
    amountMl: payload.amountMl,
    date,
    localDateKey,
  });
}

export async function getWaterSummary(userId, dateKey) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  const targetKey = dateKey || toLocalDateKey(new Date(), user.timezone);

  const [goal, logs, recent] = await Promise.all([
    DailyGoal.findOne({ userId: user._id }),
    WaterLog.find({ userId: user._id, localDateKey: targetKey }).sort({ date: -1 }),
    WaterLog.aggregate([
      { $match: { userId: user._id } },
      {
        $group: {
          _id: '$localDateKey',
          totalMl: { $sum: '$amountMl' },
          entries: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 14 },
    ]),
  ]);

  const totalMl = logs.reduce((s, l) => s + (l.amountMl || 0), 0);
  const waterTargetMl = goal?.waterTargetMl ?? 2500;

  return {
    localDateKey: targetKey,
    totalMl,
    waterTargetMl,
    logs,
    history: recent.map((r) => ({
      localDateKey: r._id,
      totalMl: r.totalMl,
      entries: r.entries,
    })),
  };
}

export async function deleteWaterLog(userId, logId) {
  const deleted = await WaterLog.findOneAndDelete({ _id: logId, userId });
  if (!deleted) throw new ApiError(404, 'Water log entry not found');
  return { deletedId: logId };
}

export async function addActivityLog(userId, payload) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  const date = payload.date ? new Date(payload.date) : new Date();
  const localDateKey = toLocalDateKey(date, user.timezone);

  return ActivityLog.create({
    userId: user._id,
    activityType: payload.activityType,
    title: payload.title || '',
    durationMin: payload.durationMin,
    distanceKm: payload.distanceKm ?? null,
    caloriesBurned: payload.caloriesBurned ?? 0,
    date,
    localDateKey,
    notes: payload.notes || '',
  });
}

export async function listActivityLogs(userId, { dateKey, limit = 50 } = {}) {
  const filter = { userId };
  if (dateKey) filter.localDateKey = dateKey;
  const logs = await ActivityLog.find(filter).sort({ localDateKey: -1, date: -1 }).limit(limit);
  const totalDurationMin = logs.reduce((s, a) => s + (a.durationMin || 0), 0);
  const totalCaloriesBurned = logs.reduce((s, a) => s + (a.caloriesBurned || 0), 0);

  return {
    logs,
    summary: {
      count: logs.length,
      totalDurationMin,
      totalCaloriesBurned,
    },
  };
}

export async function deleteActivityLog(userId, logId) {
  const deleted = await ActivityLog.findOneAndDelete({ _id: logId, userId });
  if (!deleted) throw new ApiError(404, 'Activity entry not found');
  return { deletedId: logId };
}

export async function getUserSettings(userId) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');
  return user.settings;
}

export async function updateUserSettings(userId, payload) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  if (payload.theme !== undefined) user.settings.theme = payload.theme;
  if (payload.aiMode !== undefined) user.settings.aiMode = payload.aiMode;
  if (payload.subtractExerciseCalories !== undefined) {
    user.settings.subtractExerciseCalories = payload.subtractExerciseCalories;
  }
  if (payload.mealReminders) {
    user.settings.mealReminders = {
      ...user.settings.mealReminders,
      ...payload.mealReminders,
    };
  }

  await user.save();
  return user.settings;
}
