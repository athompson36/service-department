/**
 * Email Template Selector Component
 * View and select email templates when sending quotes/invoices
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
} from 'react-native';

export interface EmailTemplate {
  id: string;
  name: string;
  description: string;
  type: 'quote' | 'invoice' | 'general';
  preview?: string;
}

export interface EmailTemplateSelectorProps {
  visible: boolean;
  templateType: 'quote' | 'invoice';
  onSelectTemplate: (template: EmailTemplate) => void;
  onClose: () => void;
}

const AVAILABLE_TEMPLATES: EmailTemplate[] = [
  {
    id: 'quote_standard',
    name: 'Standard Quote',
    description: 'Professional quote email with quote details and attachment',
    type: 'quote',
    preview: 'Dear [Customer Name],\n\nThank you for your interest in our services. Please find attached your quote [Quote Number].\n\nQuote Total: $[Amount]\n[Expiration Date]\n\nIf you have any questions or would like to proceed, please don\'t hesitate to contact us.\n\nBest regards,\nThe Service Department',
  },
  {
    id: 'quote_followup',
    name: 'Quote Follow-up',
    description: 'Follow-up email for pending quotes',
    type: 'quote',
    preview: 'Dear [Customer Name],\n\nWe wanted to follow up on quote [Quote Number] that we sent you recently.\n\nIf you have any questions or would like to discuss the quote, please let us know.\n\nBest regards,\nThe Service Department',
  },
  {
    id: 'invoice_standard',
    name: 'Standard Invoice',
    description: 'Professional invoice email with payment details',
    type: 'invoice',
    preview: 'Dear [Customer Name],\n\nPlease find attached invoice [Invoice Number] for your records.\n\nAmount Due: $[Amount]\nDue Date: [Due Date]\n\nYou can pay online using the link in the attached invoice.\n\nThank you for your business!\n\nBest regards,\nThe Service Department',
  },
  {
    id: 'invoice_payment_reminder',
    name: 'Payment Reminder',
    description: 'Reminder email for overdue invoices',
    type: 'invoice',
    preview: 'Dear [Customer Name],\n\nThis is a friendly reminder that invoice [Invoice Number] is now due.\n\nAmount Due: $[Amount]\nDue Date: [Due Date]\n\nPlease remit payment at your earliest convenience.\n\nThank you,\nThe Service Department',
  },
];

export default function EmailTemplateSelector({
  visible,
  templateType,
  onSelectTemplate,
  onClose,
}: EmailTemplateSelectorProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);

  const filteredTemplates = AVAILABLE_TEMPLATES.filter(
    template => template.type === templateType || template.type === 'general'
  );

  const handleSelect = (template: EmailTemplate) => {
    setSelectedTemplate(template);
    onSelectTemplate(template);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Select Email Template</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content}>
          <Text style={styles.subtitle}>
            Choose a template for your {templateType === 'quote' ? 'quote' : 'invoice'} email
          </Text>

          {filteredTemplates.map((template) => (
            <TouchableOpacity
              key={template.id}
              style={[
                styles.templateCard,
                selectedTemplate?.id === template.id && styles.templateCardSelected,
              ]}
              onPress={() => handleSelect(template)}
            >
              <View style={styles.templateHeader}>
                <Text style={styles.templateName}>{template.name}</Text>
                {selectedTemplate?.id === template.id && (
                  <Text style={styles.selectedBadge}>✓ Selected</Text>
                )}
              </View>
              <Text style={styles.templateDescription}>{template.description}</Text>
              {template.preview && (
                <View style={styles.previewContainer}>
                  <Text style={styles.previewLabel}>Preview:</Text>
                  <Text style={styles.previewText} numberOfLines={4}>
                    {template.preview}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={styles.customTemplateCard}
            onPress={() => {
              onSelectTemplate({
                id: 'custom',
                name: 'Custom',
                description: 'Create a custom email from scratch',
                type: templateType,
              });
              onClose();
            }}
          >
            <Text style={styles.customTemplateText}>✏️ Create Custom Email</Text>
            <Text style={styles.customTemplateDescription}>
              Write your own email message
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  closeButton: {
    padding: 8,
  },
  closeButtonText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 20,
  },
  templateCard: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
  },
  templateCardSelected: {
    borderColor: '#007AFF',
    borderWidth: 2,
    backgroundColor: '#f0f7ff',
  },
  templateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  templateName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  selectedBadge: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '600',
  },
  templateDescription: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  previewContainer: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 6,
    marginTop: 8,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  previewText: {
    fontSize: 13,
    color: '#333',
    lineHeight: 18,
    fontFamily: 'monospace',
  },
  customTemplateCard: {
    backgroundColor: '#f0f7ff',
    borderWidth: 2,
    borderColor: '#007AFF',
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 20,
    alignItems: 'center',
    marginTop: 12,
  },
  customTemplateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#007AFF',
    marginBottom: 8,
  },
  customTemplateDescription: {
    fontSize: 14,
    color: '#666',
  },
});









