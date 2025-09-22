import React, { useState, useRef } from 'react';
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
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

export default function CriarAlarmeScreen() {
  const [title, setTitle] = useState('');
  const [selectedTime, setSelectedTime] = useState(new Date());
  const [selectedDays, setSelectedDays] = useState([]);
  const [selectedSound, setSelectedSound] = useState('default');
  const [isTimePickerVisible, setTimePickerVisibility] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);

  const titleInputRef = useRef(null);

  const handleTimeConfirm = (time) => {
    setSelectedTime(time);
    setTimePickerVisibility(false);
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

    if (isRecurring && selectedDays.length === 0) {
      Alert.alert('Erro', 'Selecione pelo menos um dia da semana para alarmes recorrentes.');
      return;
    }

    try {
      setIsLoading(true);

      const newAlarm = {
        id: Date.now().toString(),
        title: title.trim(),
        time: format(selectedTime, 'HH:mm'),
        days: isRecurring ? selectedDays : [],
        soundName: selectedSound,
        isActive,
        createdAt: new Date().toISOString(),
      };

      // Save to AsyncStorage (later we'll integrate with backend)
      const existingAlarms = await AsyncStorage.getItem('alarms');
      const alarms = existingAlarms ? JSON.parse(existingAlarms) : [];
      alarms.push(newAlarm);
      await AsyncStorage.setItem('alarms', JSON.stringify(alarms));

      Alert.alert(
        'Sucesso!',
        'Alarme criado com sucesso!',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      console.error('Error saving alarm:', error);
      Alert.alert('Erro', 'Falha ao salvar o alarme. Tente novamente.');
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
        
        <Text style={styles.headerTitle}>Criar Alarme</Text>
        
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
          <TouchableOpacity
            style={styles.timeButton}
            onPress={() => setTimePickerVisibility(true)}
          >
            <Text style={styles.timeText}>
              {format(selectedTime, 'HH:mm')}
            </Text>
            <Text style={styles.timeSubtext}>Toque para alterar</Text>
          </TouchableOpacity>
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
      </ScrollView>

      {/* Time Picker Modal */}
      <DateTimePickerModal
        isVisible={isTimePickerVisible}
        mode="time"
        onConfirm={handleTimeConfirm}
        onCancel={() => setTimePickerVisibility(false)}
        is24Hour={true}
        locale="pt_BR"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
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
  timeButton: {
    alignItems: 'center',
    backgroundColor: '#2a2a2a',
    borderRadius: 20,
    paddingVertical: 40,
    marginBottom: 20,
  },
  timeText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 8,
  },
  timeSubtext: {
    fontSize: 16,
    color: '#666',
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