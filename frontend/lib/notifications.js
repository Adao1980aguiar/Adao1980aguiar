import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Configure notifications
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

class NotificationService {
  async requestPermissions() {
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        throw new Error('Permission not granted for notifications');
      }

      console.log('Notification permissions granted');
      return true;
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  }

  async scheduleAlarmNotification(alarm) {
    try {
      await this.requestPermissions();

      const { title, time, days, soundName, id } = alarm;
      const [hours, minutes] = time.split(':').map(Number);

      if (days && days.length > 0) {
        // Recurring alarm - schedule for each selected day
        const scheduledIds = [];
        
        for (const day of days) {
          const notificationDate = this.getNextDateForDay(day, hours, minutes);
          
          const notificationId = await Notifications.scheduleNotificationAsync({
            content: {
              title: '⏰ Pontual',
              body: title || 'Hora do seu alarme!',
              sound: this.getSoundFile(soundName),
              data: { alarmId: id, day, isAlarm: true },
            },
            trigger: {
              weekday: this.getDayNumber(day),
              hour: hours,
              minute: minutes,
              repeats: true,
            },
          });
          
          scheduledIds.push(notificationId);
        }
        
        return scheduledIds;
      } else {
        // One-time alarm
        const notificationDate = new Date();
        notificationDate.setHours(hours, minutes, 0, 0);
        
        // If time has passed today, schedule for tomorrow
        if (notificationDate <= new Date()) {
          notificationDate.setDate(notificationDate.getDate() + 1);
        }

        const notificationId = await Notifications.scheduleNotificationAsync({
          content: {
            title: '⏰ Pontual',
            body: title || 'Hora do seu alarme!',
            sound: this.getSoundFile(soundName),
            data: { alarmId: id, isAlarm: true },
          },
          trigger: {
            date: notificationDate,
          },
        });

        return [notificationId];
      }
    } catch (error) {
      console.error('Error scheduling alarm notification:', error);
      throw error;
    }
  }

  async cancelAlarmNotifications(notificationIds) {
    try {
      if (Array.isArray(notificationIds)) {
        await Notifications.cancelScheduledNotificationAsync(notificationIds);
      } else {
        await Notifications.cancelScheduledNotificationAsync(notificationIds);
      }
      console.log('Alarm notifications cancelled');
    } catch (error) {
      console.error('Error cancelling notifications:', error);
    }
  }

  async cancelAllAlarmNotifications() {
    try {
      const scheduledNotifications = await Notifications.getAllScheduledNotificationsAsync();
      const alarmNotifications = scheduledNotifications.filter(
        notification => notification.content.data?.isAlarm
      );
      
      for (const notification of alarmNotifications) {
        await Notifications.cancelScheduledNotificationAsync(notification.identifier);
      }
      
      console.log('All alarm notifications cancelled');
    } catch (error) {
      console.error('Error cancelling all notifications:', error);
    }
  }

  getDayNumber(dayKey) {
    const dayMap = {
      'sunday': 1,
      'monday': 2,
      'tuesday': 3,
      'wednesday': 4,
      'thursday': 5,
      'friday': 6,
      'saturday': 7,
    };
    return dayMap[dayKey] || 1;
  }

  getNextDateForDay(dayKey, hours, minutes) {
    const today = new Date();
    const dayNumber = this.getDayNumber(dayKey) - 1; // JS uses 0-6 for days
    const todayDay = today.getDay();
    
    let daysUntilTarget = dayNumber - todayDay;
    if (daysUntilTarget <= 0) {
      daysUntilTarget += 7;
    }
    
    const targetDate = new Date(today);
    targetDate.setDate(today.getDate() + daysUntilTarget);
    targetDate.setHours(hours, minutes, 0, 0);
    
    return targetDate;
  }

  getSoundFile(soundName) {
    const soundMap = {
      'default': 'default',
      'gentle': 'default',
      'energetic': 'default',
      'nature': 'default',
      'classic': 'default',
    };
    return soundMap[soundName] || 'default';
  }

  async getScheduledNotifications() {
    try {
      return await Notifications.getAllScheduledNotificationsAsync();
    } catch (error) {
      console.error('Error getting scheduled notifications:', error);
      return [];
    }
  }
}

export default new NotificationService();