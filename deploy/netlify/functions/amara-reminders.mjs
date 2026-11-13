// Sends the day's thivasam and Amavasai reminders, every day at 02:00 UTC (07:30 in Sri Lanka and India).
import { remindersFunction } from '../../api/server.mjs';

export default remindersFunction({ basePath: '__BASE_PATH__', appUrl: '__APP_URL__' });

export const config = { schedule: '0 2 * * *' };
