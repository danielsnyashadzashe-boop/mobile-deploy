import React, { useState } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from '../contexts/AuthContext'
import { useT, type TKey } from '../src/i18n'

interface DocumentUploadProps {
  documentType: string
  label: string
  onUploadComplete: (url: string) => void
  existingUrl?: string
}

export default function DocumentUpload({
  documentType,
  label,
  onUploadComplete,
  existingUrl
}: DocumentUploadProps) {
  const { guard: authGuard } = useAuth()
  const t = useT()
  const [uploading, setUploading] = useState(false)
  const [uploadedUrl, setUploadedUrl] = useState(existingUrl || '')
  // Holds a translation key so the message follows a language change.
  const [error, setError] = useState<TKey | ''>('')

  const handleFilePick = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'],
        copyToCacheDirectory: true,
      })

      if (result.canceled) return

      const file = result.assets[0]

      // Validate file size (max 5MB)
      if (file.size && file.size > 5 * 1024 * 1024) {
        setError('profile.doc.tooLarge')
        Alert.alert(t('profile.doc.tooLargeTitle'), t('profile.doc.tooLargeMsg'))
        return
      }

      await uploadFile(file)
    } catch (err) {
      console.error('File pick error:', err)
      setError('profile.doc.pickFailed')
    }
  }

  const uploadFile = async (file: any) => {
    setUploading(true)
    setError('')

    try {
      const apiUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001'

      // Create form data
      const formData = new FormData()
      formData.append('file', {
        uri: file.uri,
        type: file.mimeType,
        name: file.name,
      } as any)
      formData.append('documentType', documentType)
      formData.append('userId', authGuard?.guardPublicId || 'unknown')

      // Upload to backend
      const response = await fetch(`${apiUrl}/api/upload/document`, {
        method: 'POST',
        body: formData,
        headers: {
          'Accept': 'application/json',
        },
      })

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`)
      }

      const data = await response.json()

      if (data.success && data.url) {
        setUploadedUrl(data.url)
        onUploadComplete(data.url)
        Alert.alert(t('profile.doc.successTitle'), t('profile.doc.successMsg'))
      } else {
        throw new Error('Upload failed')
      }
    } catch (err) {
      console.error('Upload error:', err)
      setError('profile.doc.failed')
      Alert.alert(t('profile.doc.failedTitle'), t('profile.doc.failedMsg'))
    } finally {
      setUploading(false)
    }
  }

  const handleRemove = () => {
    Alert.alert(
      t('profile.doc.removeTitle'),
      t('profile.doc.removeConfirm'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.doc.remove'),
          style: 'destructive',
          onPress: () => {
            setUploadedUrl('')
            onUploadComplete('')
          }
        }
      ]
    )
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{t('profile.doc.optional', { label })}</Text>

      {uploadedUrl ? (
        <View style={styles.uploadedContainer}>
          <View style={styles.successRow}>
            <Ionicons name="checkmark-circle" size={20} color="#10B981" />
            <Text style={styles.successText}>{t('profile.doc.uploaded')}</Text>
          </View>
          <TouchableOpacity
            onPress={handleRemove}
            style={styles.removeButton}
            disabled={uploading}
            accessibilityRole="button"
          >
            <Text style={styles.removeText}>{t('profile.doc.remove')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          <TouchableOpacity
            onPress={handleFilePick}
            disabled={uploading}
            style={[styles.uploadButton, uploading && styles.uploadButtonDisabled]}
          >
            {uploading ? (
              <View style={styles.uploadingRow}>
                <ActivityIndicator size="small" color="#5B94D3" />
                <Text style={styles.uploadingText}>{t('profile.doc.uploading')}</Text>
              </View>
            ) : (
              <View style={styles.uploadRow}>
                <Ionicons name="cloud-upload-outline" size={24} color="#5B94D3" />
                <Text style={styles.uploadButtonText}>{t('profile.doc.choose')}</Text>
              </View>
            )}
          </TouchableOpacity>

          {error ? <Text style={styles.errorText}>{t(error)}</Text> : null}

          <Text style={styles.hintText}>{t('profile.doc.hint')}</Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 8,
  },
  uploadedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 12,
    padding: 16,
  },
  successRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  successText: {
    fontSize: 14,
    color: '#10B981',
    marginLeft: 8,
    fontWeight: '500',
    flexShrink: 1,
  },
  removeButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  removeText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
  },
  uploadButton: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: '#5B94D3',
    borderRadius: 12,
    padding: 16,
    borderStyle: 'dashed',
  },
  uploadButtonDisabled: {
    opacity: 0.6,
  },
  uploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadButtonText: {
    fontSize: 14,
    color: '#5B94D3',
    fontWeight: '600',
    marginLeft: 8,
    flexShrink: 1,
  },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadingText: {
    fontSize: 14,
    color: '#5B94D3',
    marginLeft: 8,
    flexShrink: 1,
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    marginTop: 8,
  },
  hintText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 8,
  },
})
