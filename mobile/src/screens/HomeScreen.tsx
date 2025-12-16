/**
 * Home Screen - Main dashboard
 * Supports edit mode for admins to reorder and customize menu items
 */

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../types/navigation';
import { homeLayoutService, MenuItem } from '../services/homeLayoutService';
import * as costSavingsService from '../services/costSavingsService';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp>();
  const { user, isAdmin } = useAuth();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editIcon, setEditIcon] = useState('');
  const [monthlySavings, setMonthlySavings] = useState<number | null>(null);
  const [loadingSavings, setLoadingSavings] = useState(true);

  useEffect(() => {
    loadMenuItems();
    loadCostSavings();
  }, [isAdmin]);

  const loadCostSavings = async () => {
    try {
      setLoadingSavings(true);
      const total = await costSavingsService.getTotalMonthlySavings();
      setMonthlySavings(total);
    } catch (error) {
      console.error('Error loading cost savings:', error);
      setMonthlySavings(null);
    } finally {
      setLoadingSavings(false);
    }
  };

  const loadMenuItems = async () => {
    try {
      setLoading(true);
      const items = await homeLayoutService.getLayout(isAdmin || false);
      setMenuItems(items);
    } catch (error) {
      console.error('Error loading menu items:', error);
      // Fallback to default
      const items = await homeLayoutService.getLayout(isAdmin || false);
      setMenuItems(items);
    } finally {
      setLoading(false);
    }
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newItems = [...menuItems];
    [newItems[index - 1], newItems[index]] = [newItems[index], newItems[index - 1]];
    // Update order values
    newItems.forEach((item, i) => {
      item.order = i;
    });
    setMenuItems(newItems);
    saveLayout(newItems);
  };

  const handleMoveDown = (index: number) => {
    if (index === menuItems.length - 1) return;
    const newItems = [...menuItems];
    [newItems[index], newItems[index + 1]] = [newItems[index + 1], newItems[index]];
    // Update order values
    newItems.forEach((item, i) => {
      item.order = i;
    });
    setMenuItems(newItems);
    saveLayout(newItems);
  };

  const handleToggleVisibility = (item: MenuItem) => {
    const newItems = menuItems.map(i => 
      i.id === item.id ? { ...i, visible: !i.visible } : i
    );
    setMenuItems(newItems);
    saveLayout(newItems);
  };

  const handleEdit = (item: MenuItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditIcon(item.icon);
  };

  const handleSaveEdit = () => {
    if (!editingItem) return;
    if (!editTitle.trim()) {
      Alert.alert('Error', 'Title cannot be empty');
      return;
    }
    const newItems = menuItems.map(item =>
      item.id === editingItem.id
        ? { ...item, title: editTitle.trim(), icon: editIcon.trim() || item.icon }
        : item
    );
    setMenuItems(newItems);
    saveLayout(newItems);
    setEditingItem(null);
    setEditTitle('');
    setEditIcon('');
  };

  const handleReset = () => {
    Alert.alert(
      'Reset Layout',
      'Are you sure you want to reset to the default layout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              await homeLayoutService.resetLayout();
              await loadMenuItems();
              Alert.alert('Success', 'Layout reset to default');
            } catch (error) {
              Alert.alert('Error', 'Failed to reset layout');
            }
          },
        },
      ]
    );
  };

  const saveLayout = async (items: MenuItem[]) => {
    try {
      await homeLayoutService.saveLayout(items);
    } catch (error) {
      console.error('Error saving layout:', error);
      Alert.alert('Error', 'Failed to save layout changes');
    }
  };

  const handleSaveEditMode = () => {
    saveLayout(menuItems);
    setEditMode(false);
    Alert.alert('Success', 'Layout saved successfully');
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <View>
            <Text style={styles.greeting}>Welcome back, {user?.name}!</Text>
            <Text style={styles.role}>{isAdmin ? 'Administrator' : 'Staff'}</Text>
          </View>
          {isAdmin && (
            <TouchableOpacity
              style={[styles.editButton, editMode && styles.editButtonActive]}
              onPress={() => {
                if (editMode) {
                  handleSaveEditMode();
                } else {
                  setEditMode(true);
                }
              }}
            >
              <Text style={styles.editButtonText}>{editMode ? 'Done' : 'Edit'}</Text>
            </TouchableOpacity>
          )}
        </View>
        {editMode && isAdmin && (
          <View style={styles.editModeBar}>
            <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
              <Text style={styles.resetButtonText}>Reset to Default</Text>
            </TouchableOpacity>
            <Text style={styles.editHint}>Tap items to edit, use arrows to reorder</Text>
          </View>
        )}
      </View>

      {/* Cost Savings Card */}
      {monthlySavings !== null && (
        <View style={styles.savingsCard}>
          <View style={styles.savingsHeader}>
            <Text style={styles.savingsIcon}>💰</Text>
            <View style={styles.savingsInfo}>
              <Text style={styles.savingsLabel}>Money Saved This Month</Text>
              {loadingSavings ? (
                <ActivityIndicator size="small" color="#34C759" />
              ) : (
                <Text style={styles.savingsAmount}>
                  ${monthlySavings.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </Text>
              )}
            </View>
          </View>
          <Text style={styles.savingsSubtext}>
            Lower overhead, reduced fees, and automation savings
          </Text>
        </View>
      )}

      <View style={styles.menuGrid}>
        {menuItems.map((item, index) => (
          <View key={item.id} style={styles.menuItemContainer}>
            {editMode && isAdmin && (
              <View style={styles.editControls}>
                <TouchableOpacity
                  style={[styles.moveButton, index === 0 && styles.moveButtonDisabled]}
                  onPress={() => handleMoveUp(index)}
                  disabled={index === 0}
                >
                  <Text style={styles.moveButtonText}>↑</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.moveButton, index === menuItems.length - 1 && styles.moveButtonDisabled]}
                  onPress={() => handleMoveDown(index)}
                  disabled={index === menuItems.length - 1}
                >
                  <Text style={styles.moveButtonText}>↓</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toggleButton, !item.visible && styles.toggleButtonHidden]}
                  onPress={() => handleToggleVisibility(item)}
                >
                  <Text style={styles.toggleButtonText}>{item.visible ? '👁️' : '👁️‍🗨️'}</Text>
                </TouchableOpacity>
              </View>
            )}
            <TouchableOpacity
              style={[
                styles.menuItem,
                { borderLeftColor: item.color },
                !item.visible && styles.menuItemHidden,
                editMode && styles.menuItemEditMode,
              ]}
              onPress={() => {
                if (editMode && isAdmin) {
                  handleEdit(item);
                } else if (item.visible) {
                  if (item.tab) {
                    const tabScreen = item.screen as 'Jobs' | 'Customers';
                    navigation.navigate('Main', { screen: tabScreen });
                  } else {
                    const screenName = item.screen as keyof RootStackParamList;
                    if (screenName !== 'Main' && screenName !== 'Login') {
                      (navigation as any).navigate(screenName);
                    }
                  }
                }
              }}
            >
              <Text style={styles.menuIcon}>{item.icon}</Text>
              <Text style={styles.menuTitle}>{item.title}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* Edit Item Modal */}
      <Modal
        visible={editingItem !== null}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditingItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Menu Item</Text>
            
            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Title</Text>
              <TextInput
                style={styles.modalInput}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Menu item title"
              />
            </View>

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Icon (emoji)</Text>
              <TextInput
                style={styles.modalInput}
                value={editIcon}
                onChangeText={setEditIcon}
                placeholder="e.g., 📋"
                maxLength={2}
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setEditingItem(null);
                  setEditTitle('');
                  setEditIcon('');
                }}
              >
                <Text style={styles.modalButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonSave]}
                onPress={handleSaveEdit}
              >
                <Text style={[styles.modalButtonText, styles.modalButtonTextSave]}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  role: {
    fontSize: 14,
    color: '#666',
    textTransform: 'uppercase',
  },
  editButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  editButtonActive: {
    backgroundColor: '#34C759',
  },
  editButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  editModeBar: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  resetButton: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#FF3B30',
    borderRadius: 6,
    marginBottom: 8,
  },
  resetButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  editHint: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
  },
  savingsCard: {
    backgroundColor: '#34C759',
    margin: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  savingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  savingsIcon: {
    fontSize: 32,
    marginRight: 12,
  },
  savingsInfo: {
    flex: 1,
  },
  savingsLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 4,
  },
  savingsAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFF',
  },
  savingsSubtext: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 4,
  },
  menuGrid: {
    padding: 16,
  },
  menuItemContainer: {
    marginBottom: 12,
  },
  editControls: {
    flexDirection: 'row',
    marginBottom: 4,
    gap: 4,
  },
  moveButton: {
    backgroundColor: '#007AFF',
    width: 32,
    height: 32,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 4,
  },
  moveButtonDisabled: {
    backgroundColor: '#ccc',
    opacity: 0.5,
  },
  moveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  toggleButton: {
    backgroundColor: '#34C759',
    width: 32,
    height: 32,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleButtonHidden: {
    backgroundColor: '#8E8E93',
  },
  toggleButtonText: {
    fontSize: 16,
  },
  menuItem: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 20,
    borderLeftWidth: 4,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  menuItemEditMode: {
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
  },
  menuItemHidden: {
    opacity: 0.4,
  },
  menuIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  menuTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
  },
  modalField: {
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 20,
    gap: 12,
  },
  modalButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  modalButtonCancel: {
    backgroundColor: '#f5f5f5',
  },
  modalButtonSave: {
    backgroundColor: '#007AFF',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  modalButtonTextSave: {
    color: '#fff',
  },
});

