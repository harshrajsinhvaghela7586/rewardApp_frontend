import React, { forwardRef, useContext, useImperativeHandle, useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { FileText, Image as ImageIcon, X } from 'lucide-react-native';
import { colors, radius } from '../theme/theme';
import { ScreenScrollContext } from './Screen';

// Upload tile. When `error` is set the border turns red and the message is shown below; ref.current.focus() scrolls to it.
const UploadBox = forwardRef(function UploadBox(
  { title, file, onPress, onRemove, error, subtitle = 'JPG, PNG or PDF · Max 5 MB' },
  ref
) {
  const screen = useContext(ScreenScrollContext);
  const wrapRef = useRef(null);
  useImperativeHandle(ref, () => ({ focus: () => screen?.scrollToInput(wrapRef.current) }));

  return (
    <View ref={wrapRef} collapsable={false} style={styles.wrap}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={file?.uri ? `${title}. Tap to change the file` : title}
        style={[styles.box, error ? styles.boxError : null]}
      >
        {file?.uri ? (
          <View style={styles.previewWrap}>
            {file.type === 'application/pdf' ? (
              <View style={styles.pdf}>
                <FileText size={38} color={colors.blue} />
                <Text style={styles.pdfName} numberOfLines={2}>{file.name || 'PDF document'}</Text>
              </View>
            ) : (
              <Image source={{ uri: file.uri }} style={styles.preview} />
            )}
            <Pressable
              onPress={onRemove}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Remove this file"
              style={styles.remove}
            >
              <X size={16} color={colors.white} />
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.icon}><ImageIcon size={25} color={colors.blue} /></View>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.sub}>{subtitle}</Text>
          </>
        )}
      </Pressable>
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
    </View>
  );
});

export default UploadBox;

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  box: { minHeight: 155, borderWidth: 1, borderStyle: 'dashed', borderColor: '#B9C8DE', borderRadius: radius.md, backgroundColor: '#FBFDFF', alignItems: 'center', justifyContent: 'center', padding: 14 },
  boxError: { borderColor: colors.danger, backgroundColor: '#FFF8F8' },
  error: { fontSize: 12, color: colors.danger, marginTop: 6 },
  icon: { width: 50, height: 50, borderRadius: 12, backgroundColor: colors.blueSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  title: { fontSize: 14, fontWeight: '800', color: colors.text, textAlign: 'center' },
  sub: { fontSize: 11, color: colors.muted, marginTop: 6, textAlign: 'center' },
  previewWrap: { width: '100%', height: 190, borderRadius: 10, overflow: 'hidden', position: 'relative' },
  pdf: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blueSoft, padding: 12 },
  pdfName: { marginTop: 8, fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' },
  preview: { width: '100%', height: '100%', resizeMode: 'cover' },
  remove: { position: 'absolute', right: 8, top: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(20,33,61,.8)', alignItems: 'center', justifyContent: 'center' },
});
