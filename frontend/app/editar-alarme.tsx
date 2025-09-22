import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ApiService from '../lib/api';
import NotificationService from '../lib/notifications';

const DAYS_OF_WEEK = [
  { key: 'sunday', label: 'Dom', fullName: 'Domingo' },
  { key: 'monday', label: 'Seg', fullName: 'Segunda' },
  { key: 'tuesday', label: 'Ter', fullName: 'Terça' },
  { key: 'wednesday', label: 'Qua', fullName: 'Quarta' },
  { key: 'thursday', label: 'Qui', fullName: 'Quinta' },
  { key: 'friday', label: 'Sex', fullName: 'Sexta' },
  { key: 'saturday', label: 'Sáb', fullName: 'Sábado' },
];

const SOUND_OPTIONS = [
  { key: 'default', label: 'Padrão', icon: 'musical-notes-outline' },
  { key: 'gentle', label: 'Suave', icon: 'leaf-outline' },
  { key: 'energetic', label: 'Energético', icon: 'flash-outline' },
  { key: 'nature', label: 'Natureza', icon: 'flower-outline' },
  { key: 'classic', label: 'Clássico', icon: 'radio-outline' },
];

export default function EditarAlarmeScreen() {
  const { id } = useLocalSearchParams();
  const [title, setTitle] = useState('');
  const [hours, setHours] = useState('07');
  const [minutes, setMinutes] = useState('00');
  const [selectedDays, setSelectedDays] = useState([]);
  const [selectedSound, setSelectedSound] = useState('default');
  const [isActive, setIsActive] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingAlarm, setIsLoadingAlarm] = useState(true);
  const [isRecurring, setIsRecurring] = useState(false);
  const [currentAlarm, setCurrentAlarm] = useState(null);

  const titleInputRef = useRef(null);

  useEffect(() => {
    loadAlarm();
  }, [id]);

  const loadAlarm = async () => {
    try {
      setIsLoadingAlarm(true);
      
      // Try to load from backend first
      try {
        const alarm = await ApiService.getAlarm(id);
        populateForm(alarm);
      } catch (apiError) {
        console.warn('Backend unavailable, loading from AsyncStorage:', apiError);
        
        // Fallback to AsyncStorage
        const savedAlarms = await AsyncStorage.getItem('alarms');
        if (savedAlarms) {
          const alarms = JSON.parse(savedAlarms);
          const alarm = alarms.find(a => a.id === id);
          if (alarm) {
            populateForm(alarm);
          } else {
            Alert.alert('Erro', 'Alarme não encontrado.');
            router.back();
          }
        } else {
          Alert.alert('Erro', 'Alarme não encontrado.');
          router.back();
        }
      }
    } catch (error) {
      console.error('Error loading alarm:', error);
      Alert.alert('Erro', 'Falha ao carregar alarme.');
      router.back();
    } finally {
      setIsLoadingAlarm(false);
    }
  };

  const populateForm = (alarm) => {
    setCurrentAlarm(alarm);
    setTitle(alarm.title);
    
    const [h, m] = alarm.time.split(':');
    setHours(h);
    setMinutes(m);
    
    setSelectedDays(alarm.days || []);
    setSelectedSound(alarm.soundName || 'default');
    setIsActive(alarm.isActive);
    setIsRecurring(alarm.days && alarm.days.length > 0);
  };

  const toggleDay = (dayKey) => {
    setSelectedDays(prev => {
      if (prev.includes(dayKey)) {
        return prev.filter(day => day !== dayKey);
      } else {
        return [...prev, dayKey];
      }
    });
  };

  const selectAllDays = () => {
    if (selectedDays.length === 7) {
      setSelectedDays([]);
    } else {
      setSelectedDays(DAYS_OF_WEEK.map(day => day.key));
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Erro', 'Por favor, digite um nome para o alarme.');
      titleInputRef.current?.focus();
      return;
    }

    // Validate hours and minutes
    const h = parseInt(hours);
    const m = parseInt(minutes);
    if (h < 0 || h > 23 || m < 0 || m > 59) {
      Alert.alert('Erro', 'Por favor, digite um horário válido (00:00 - 23:59).');
      return;
    }

    if (isRecurring && selectedDays.length === 0) {
      Alert.alert('Erro', 'Selecione pelo menos um dia da semana para alarmes recorrentes.');
      return;
    }

    try {
      setIsLoading(true);

      const updatedAlarm = {
        title: title.trim(),
        time: `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`,
        days: isRecurring ? selectedDays : [],
        soundName: selectedSound,
        isActive,
      };

      let savedAlarm;

      // Try to update in backend first
      try {
        savedAlarm = await ApiService.updateAlarm(id, updatedAlarm);
        console.log('Alarm updated in backend:', savedAlarm);
      } catch (apiError) {
        console.warn('Backend update failed, using local storage:', apiError);
        
        // Fallback to AsyncStorage
        savedAlarm = {
          ...currentAlarm,
          ...updatedAlarm,
          updatedAt: new Date().toISOString(),
        };
        
        const existingAlarms = await AsyncStorage.getItem('alarms');
        const alarms = existingAlarms ? JSON.parse(existingAlarms) : [];
        const alarmIndex = alarms.findIndex(a => a.id === id);
        
        if (alarmIndex !== -1) {
          alarms[alarmIndex] = savedAlarm;
          await AsyncStorage.setItem('alarms', JSON.stringify(alarms));
        }
      }

      // Cancel old notifications
      if (currentAlarm.notificationIds) {
        await NotificationService.cancelAlarmNotifications(currentAlarm.notificationIds);
      }

      // Schedule new notifications if alarm is active
      if (savedAlarm.isActive) {
        try {
          const notificationIds = await NotificationService.scheduleAlarmNotification(savedAlarm);
          console.log('New notifications scheduled:', notificationIds);
        } catch (notificationError) {
          console.warn('Failed to schedule notifications:', notificationError);
          Alert.alert(
            'Aviso',
            'Alarme atualizado, mas as notificações podem não funcionar. Verifique as permissões.'
          );
        }
      }

      Alert.alert(
        'Sucesso!',
        'Alarme atualizado com sucesso!',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      console.error('Error updating alarm:', error);
      Alert.alert('Erro', 'Falha ao atualizar o alarme. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const formatSelectedDays = () => {
    if (selectedDays.length === 0) return 'Uma vez';
    if (selectedDays.length === 7) return 'Todos os dias';
    return selectedDays.map(dayKey => 
      DAYS_OF_WEEK.find(day => day.key === dayKey)?.label
    ).join(', ');
  };

  if (isLoadingAlarm) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Carregando alarme...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1a1a1a" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>Editar Alarme</Text>
        
        <TouchableOpacity
          style={[styles.saveButton, (!title.trim() || isLoading) && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={!title.trim() || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#007AFF" />
          ) : (
            <Text style={styles.saveButtonText}>Salvar</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Time Picker */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Horário</Text>
          <View style={styles.timeContainer}>
            <TextInput
              style={styles.timeInput}
              value={hours}
              onChangeText={(text) => {
                if (text.length <= 2 && /^\d*$/.test(text)) {
                  setHours(text);
                }
              }}
              placeholder="07"
              placeholderTextColor="#666"
              keyboardType="numeric"
              maxLength={2}
            />
            <Text style={styles.timeSeparator}>:</Text>
            <TextInput
              style={styles.timeInput}
              value={minutes}
              onChangeText={(text) => {
                if (text.length <= 2 && /^\d*$/.test(text)) {
                  setMinutes(text);
                }
              }}
              placeholder="00"
              placeholderTextColor="#666"
              keyboardType="numeric"
              maxLength={2}
            />
          </View>
          <Text style={styles.timeDisplay}>
            {`${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`}
          </Text>
        </View>

        {/* Alarm Title */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Nome do Alarme</Text>
          <TextInput
            ref={titleInputRef}
            style={styles.titleInput}
            value={title}
            onChangeText={setTitle}
            placeholder="Ex: Acordar para trabalhar"
            placeholderTextColor="#666"
            maxLength={50}
          />
        </View>

        {/* Recurring Toggle */}
        <View style={styles.section}>
          <View style={styles.switchRow}>
            <View>
              <Text style={styles.sectionTitle}>Alarme Recorrente</Text>
              <Text style={styles.sectionSubtitle}>
                Repetir em dias específicos
              </Text>
            </View>
            <Switch
              value={isRecurring}
              onValueChange={setIsRecurring}
              trackColor={{ false: '#333', true: '#007AFF33' }}
              thumbColor={isRecurring ? '#007AFF' : '#666'}
            />
          </View>
        </View>

        {/* Days Selection */}
        {isRecurring && (
          <View style={styles.section}>
            <View style={styles.daysHeader}>
              <Text style={styles.sectionTitle}>Repetir em</Text>
              <TouchableOpacity onPress={selectAllDays}>
                <Text style={styles.selectAllText}>
                  {selectedDays.length === 7 ? 'Desmarcar todos' : 'Todos os dias'}
                </Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.daysContainer}>
              {DAYS_OF_WEEK.map((day) => (
                <TouchableOpacity
                  key={day.key}
                  style={[
                    styles.dayButton,
                    selectedDays.includes(day.key) && styles.dayButtonSelected
                  ]}
                  onPress={() => toggleDay(day.key)}
                >
                  <Text
                    style={[
                      styles.dayButtonText,
                      selectedDays.includes(day.key) && styles.dayButtonTextSelected
                    ]}
                  >
                    {day.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            
            <Text style={styles.selectedDaysText}>
              {formatSelectedDays()}
            </Text>
          </View>
        )}

        {/* Sound Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Som do Alarme</Text>
          <View style={styles.soundContainer}>
            {SOUND_OPTIONS.map((sound) => (
              <TouchableOpacity
                key={sound.key}
                style={[
                  styles.soundOption,
                  selectedSound === sound.key && styles.soundOptionSelected
                ]}
                onPress={() => setSelectedSound(sound.key)}
              >
                <Ionicons
                  name={sound.icon}
                  size={24}
                  color={selectedSound === sound.key ? '#007AFF' : '#666'}
                />
                <Text
                  style={[
                    styles.soundOptionText,
                    selectedSound === sound.key && styles.soundOptionTextSelected
                  ]}
                >
                  {sound.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Active Toggle */}
        <View style={styles.section}>
          <View style={styles.switchRow}>
            <View>
              <Text style={styles.sectionTitle}>Ativar Alarme</Text>
              <Text style={styles.sectionSubtitle}>
                O alarme será ativado automaticamente
              </Text>
            </View>
            <Switch
              value={isActive}
              onValueChange={setIsActive}
              trackColor={{ false: '#333', true: '#007AFF33' }}
              thumbColor={isActive ? '#007AFF' : '#666'}
            />
          </View>
        </View>
        
        <View style={{ height: 100 }} />
      </ScrollView>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  saveButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    minWidth: 60,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  section: {
    marginVertical: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 12,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    paddingVertical: 20,
    marginBottom: 10,
  },
  timeInput: {
    backgroundColor: '#333',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 24,
    color: '#fff',
    textAlign: 'center',
    minWidth: 60,
    marginHorizontal: 8,
  },
  timeSeparator: {
    fontSize: 24,
    color: '#007AFF',
    fontWeight: 'bold',
  },
  timeDisplay: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#007AFF',
    textAlign: 'center',
  },
  titleInput: {
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    color: '#fff',
    borderWidth: 1,
    borderColor: '#333',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  daysHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  selectAllText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  daysContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  dayButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2a2a2a',
    borderWidth: 1,
    borderColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayButtonSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  dayButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  dayButtonTextSelected: {
    color: '#fff',
  },
  selectedDaysText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  soundContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  soundOption: {
    width: '48%',
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginBottom: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  soundOptionSelected: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    borderColor: '#007AFF',
  },
  soundOptionText: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  soundOptionTextSelected: {
    color: '#007AFF',
  },
});