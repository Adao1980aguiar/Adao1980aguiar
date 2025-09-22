import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  FlatList,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ApiService from '../lib/api';
import NotificationService from '../lib/notifications';

interface Alarm {
  id: string;
  title: string;
  time: string;
  days: string[];
  isActive: boolean;
  soundName: string;
  createdAt: string;
  updatedAt?: string;
  notificationIds?: string[];
}

export default function AlarmesScreen() {
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      router.replace('/');
      return;
    }
    setUser(currentUser);
    loadAlarms();
    
    // Request notification permissions on component mount
    NotificationService.requestPermissions();
  }, []);

  const loadAlarms = async () => {
    try {
      setIsLoading(true);
      
      // Try to load from backend first
      try {
        const backendAlarms = await ApiService.getAlarms();
        setAlarms(backendAlarms);
        
        // Sync with AsyncStorage as backup
        await AsyncStorage.setItem('alarms', JSON.stringify(backendAlarms));
      } catch (apiError) {
        console.warn('Backend unavailable, loading from AsyncStorage:', apiError);
        
        // Fallback to AsyncStorage
        const savedAlarms = await AsyncStorage.getItem('alarms');
        if (savedAlarms) {
          setAlarms(JSON.parse(savedAlarms));
        }
      }
    } catch (error) {
      console.error('Error loading alarms:', error);
      Alert.alert('Erro', 'Falha ao carregar alarmes.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadAlarms();
    setIsRefreshing(false);
  };

  const handleSignOut = async () => {
    Alert.alert(
      'Sair',
      'Tem certeza que deseja sair da sua conta?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOut(auth);
              await AsyncStorage.clear();
              await NotificationService.cancelAllAlarmNotifications();
              router.replace('/');
            } catch (error) {
              console.error('Sign out error:', error);
            }
          },
        },
      ]
    );
  };

  const toggleAlarm = async (alarm: Alarm) => {
    try {
      const updatedAlarm = { ...alarm, isActive: !alarm.isActive };
      
      // Try backend first
      try {
        await ApiService.toggleAlarm(alarm.id);
      } catch (apiError) {
        console.warn('Backend toggle failed:', apiError);
      }
      
      // Update local state
      const updatedAlarms = alarms.map(a =>
        a.id === alarm.id ? updatedAlarm : a
      );
      setAlarms(updatedAlarms);
      
      // Update AsyncStorage
      await AsyncStorage.setItem('alarms', JSON.stringify(updatedAlarms));
      
      // Handle notifications
      if (updatedAlarm.isActive) {
        // Schedule notifications
        const notificationIds = await NotificationService.scheduleAlarmNotification(updatedAlarm);
        updatedAlarm.notificationIds = notificationIds;
      } else {
        // Cancel notifications
        if (alarm.notificationIds) {
          await NotificationService.cancelAlarmNotifications(alarm.notificationIds);
        }
      }
      
    } catch (error) {
      console.error('Error toggling alarm:', error);
      Alert.alert('Erro', 'Falha ao alterar status do alarme.');
    }
  };

  const deleteAlarm = async (alarm: Alarm) => {
    Alert.alert(
      'Excluir Alarme',
      'Tem certeza que deseja excluir este alarme?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              // Try backend first
              try {
                await ApiService.deleteAlarm(alarm.id);
              } catch (apiError) {
                console.warn('Backend delete failed:', apiError);
              }
              
              // Update local state
              const updatedAlarms = alarms.filter(a => a.id !== alarm.id);
              setAlarms(updatedAlarms);
              
              // Update AsyncStorage
              await AsyncStorage.setItem('alarms', JSON.stringify(updatedAlarms));
              
              // Cancel notifications
              if (alarm.notificationIds) {
                await NotificationService.cancelAlarmNotifications(alarm.notificationIds);
              }
              
            } catch (error) {
              console.error('Error deleting alarm:', error);
              Alert.alert('Erro', 'Falha ao excluir alarme.');
            }
          },
        },
      ]
    );
  };

  const formatDays = (days: string[]) => {
    if (days.length === 7) return 'Todos os dias';
    if (days.length === 0) return 'Uma vez';
    
    const dayNames = {
      'monday': 'Seg',
      'tuesday': 'Ter',
      'wednesday': 'Qua',
      'thursday': 'Qui',
      'friday': 'Sex',
      'saturday': 'Sáb',
      'sunday': 'Dom'
    };
    
    return days.map(day => dayNames[day]).join(', ');
  };

  const renderAlarmItem = ({ item }: { item: Alarm }) => (
    <View style={styles.alarmCard}>
      <View style={styles.alarmHeader}>
        <View style={styles.alarmInfo}>
          <Text style={styles.alarmTime}>{item.time}</Text>
          <Text style={styles.alarmTitle}>{item.title}</Text>
          <Text style={styles.alarmDays}>{formatDays(item.days)}</Text>
        </View>
        
        <TouchableOpacity
          style={[styles.toggleButton, item.isActive && styles.toggleButtonActive]}
          onPress={() => toggleAlarm(item)}
        >
          <View style={[styles.toggleSwitch, item.isActive && styles.toggleSwitchActive]} />
        </TouchableOpacity>
      </View>
      
      <View style={styles.alarmActions}>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => router.push(`/editar-alarme?id=${item.id}`)}
        >
          <Ionicons name="pencil-outline" size={16} color="#007AFF" />
          <Text style={styles.actionButtonText}>Editar</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => deleteAlarm(item)}
        >
          <Ionicons name="trash-outline" size={16} color="#FF3B30" />
          <Text style={[styles.actionButtonText, styles.deleteButtonText]}>Excluir</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Carregando alarmes...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a1a" />
      
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Meus Alarmes</Text>
          <Text style={styles.headerSubtitle}>
            Olá, {user?.displayName || 'Usuário'}
          </Text>
        </View>
        
        <TouchableOpacity style={styles.profileButton} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={24} color="#666" />
        </TouchableOpacity>
      </View>

      {/* Alarms List */}
      {alarms.length === 0 ? (
        <View style={styles.emptyContainer}>
          {/* Imagem de relógio com agenda */}
          <View style={styles.emptyImageContainer}>
            <Image 
              source={{ uri: 'https://images.pexels.com/photos/714701/pexels-photo-714701.jpeg' }}
              style={styles.clockScheduleImage}
              resizeMode="cover"
            />
          </View>
          
          <Ionicons name="alarm-outline" size={80} color="#333" />
          <Text style={styles.emptyTitle}>Nenhum alarme configurado</Text>
          <Text style={styles.emptySubtitle}>
            Toque no botão + para criar seu primeiro alarme
          </Text>
        </View>
      ) : (
        <FlatList
          data={alarms}
          renderItem={renderAlarmItem}
          keyExtractor={(item) => item.id}
          style={styles.alarmsList}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.alarmsListContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor="#007AFF"
              colors={['#007AFF']}
            />
          }
        />
      )}

      {/* Add Alarm Button */}
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => router.push('/criar-alarme')}
      >
        <Ionicons name="add" size={32} color="#fff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  profileButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyImageContainer: {
    width: 180,
    height: 120,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 20,
    shadowColor: '#007AFF',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  clockScheduleImage: {
    width: '100%',
    height: '100%',
    opacity: 0.8,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#666',
    marginTop: 20,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#444',
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 22,
  },
  alarmsList: {
    flex: 1,
  },
  alarmsListContent: {
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  alarmCard: {
    backgroundColor: '#2a2a2a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  alarmHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  alarmInfo: {
    flex: 1,
  },
  alarmTime: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  alarmTitle: {
    fontSize: 16,
    color: '#ccc',
    marginBottom: 2,
  },
  alarmDays: {
    fontSize: 14,
    color: '#666',
  },
  toggleButton: {
    width: 60,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#444',
    padding: 2,
    justifyContent: 'center',
  },
  toggleButtonActive: {
    backgroundColor: '#007AFF',
  },
  toggleSwitch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#666',
    alignSelf: 'flex-start',
  },
  toggleSwitchActive: {
    backgroundColor: '#fff',
    alignSelf: 'flex-end',
  },
  alarmActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
  },
  deleteButton: {
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
  },
  actionButtonText: {
    fontSize: 14,
    color: '#007AFF',
    marginLeft: 6,
    fontWeight: '500',
  },
  deleteButtonText: {
    color: '#FF3B30',
  },
  addButton: {
    position: 'absolute',
    bottom: 30,
    right: 24,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#007AFF',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});