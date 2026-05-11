import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CertificateResponse } from '../api/certify';
import { verifyImage, type VerifyApiResponse } from '../api/verify';
import { theme } from '../theme';

function friendlyErrorMessage(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('tempo esgotado') || m.includes('timeout')) {
    return 'Está demorando demais. Confira sua internet e tente outra vez.';
  }
  if (m.includes('rede') || m.includes('network') || m.includes('conectar')) {
    return 'Não conseguimos completar a consulta. Confira o Wi‑Fi e se o Aletheia está ligado na sua rede.';
  }
  if (m.includes('não configurado') || m.includes('endereço')) {
    return 'Toque no ícone de ajustes no topo e confira se o endereço está certo.';
  }
  return 'Algo deu errado ao verificar. Tente de novo daqui a pouco.';
}

type Props = {
  apiBaseUrl: string;
};

export function VerifyScreen({ apiBaseUrl }: Props) {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = ImagePicker.useMediaLibraryPermissions();

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyApiResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickImage = useCallback(async () => {
    setError(null);
    setResult(null);

    if (!permission?.granted) {
      const r = await requestPermission();
      if (!r.granted) {
        setError('Precisamos da sua permissão para acessar as fotos do telefone e fazer a verificação.');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.88,
    });

    if (picked.canceled || !picked.assets?.[0]?.uri) return;

    setImageUri(picked.assets[0].uri);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [permission?.granted, requestPermission]);

  const runVerify = useCallback(async () => {
    if (!imageUri || !apiBaseUrl.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const out = await verifyImage(apiBaseUrl, imageUri);
      setResult(out);
      await Haptics.notificationAsync(
        out.certified ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
      );
    } catch (e) {
      const raw = e instanceof Error ? e.message : '';
      setError(friendlyErrorMessage(raw || 'erro'));
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setBusy(false);
    }
  }, [apiBaseUrl, imageUri]);

  const resetFlow = useCallback(() => {
    setImageUri(null);
    setResult(null);
    setError(null);
  }, []);

  const cert = result?.certificate as CertificateResponse | undefined | null;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.scrollInner,
        { paddingBottom: Math.max(insets.bottom, 24) },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.headline}>Essa foto já foi registrada?</Text>
      <Text style={styles.lead}>
        Escolha uma foto que já está no seu telefone. Nós consultamos o sistema e dizemos se ela já passou pelo
        registro do Aletheia.
      </Text>

      {!imageUri ? (
        <View style={styles.emptyCard}>
          <View style={styles.frameIcon}>
            <View style={styles.frameCornerTL} />
            <View style={styles.frameCornerBR} />
          </View>
          <Pressable
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            onPress={() => void pickImage()}
          >
            <Text style={styles.primaryBtnText}>Escolher uma foto</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.previewBlock}>
          <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="cover" />
          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          {!result ? (
            <View style={styles.row}>
              <Pressable
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                onPress={resetFlow}
                disabled={busy}
              >
                <Text style={styles.secondaryBtnText}>Outra imagem</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.primaryBtn, styles.flex, pressed && styles.pressed]}
                onPress={() => void runVerify()}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator color={theme.textOnPaper} />
                ) : (
                  <Text style={styles.primaryBtnText}>Verificar agora</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.resultBlock}>
              {result.certified && cert ? (
                <View style={styles.successCard}>
                  <Text style={styles.successLabel}>Sim — está registrada</Text>
                  <Text style={styles.successLead}>
                    Esta foto já consta no sistema. Abaixo estão a data e os dados que guardamos junto do registro.
                  </Text>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Quando foi registrada</Text>
                    <Text style={styles.metaValuePlain} selectable>
                      {new Date(cert.created_at).toLocaleString('pt-BR', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Quem registrou</Text>
                    <Text style={styles.metaValuePlain} numberOfLines={3} selectable>
                      {cert.registrant || '—'}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={styles.notFoundCard}>
                  <Text style={styles.notFoundTitle}>Não encontramos</Text>
                  <Text style={styles.notFoundBody}>
                    Para esta imagem, não há registro no sistema. Pode ser que ela nunca tenha sido enviada por aqui,
                    ou que tenha mudado bastante depois do registro original (por exemplo, recorte forte ou edição).
                  </Text>
                </View>
              )}
              <Pressable style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]} onPress={resetFlow}>
                <Text style={styles.primaryBtnText}>Nova consulta</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  scrollInner: {
    paddingHorizontal: 22,
    paddingTop: 8,
    flexGrow: 1,
  },
  headline: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 26,
    color: theme.textPrimary,
    marginBottom: 10,
    letterSpacing: 0.3,
  },
  lead: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: theme.textMuted,
    marginBottom: 28,
  },
  emptyCard: {
    backgroundColor: theme.bgElevated,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.stroke,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 22,
  },
  frameIcon: {
    width: 120,
    height: 88,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  frameCornerTL: {
    position: 'absolute',
    top: 6,
    left: 18,
    width: 36,
    height: 36,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderColor: theme.accent,
    borderTopLeftRadius: 4,
    opacity: 0.9,
  },
  frameCornerBR: {
    position: 'absolute',
    bottom: 6,
    right: 18,
    width: 36,
    height: 36,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderColor: theme.accent,
    borderBottomRightRadius: 4,
    opacity: 0.9,
  },
  previewBlock: {
    gap: 16,
  },
  preview: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 14,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.stroke,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  flex: { flex: 1 },
  primaryBtn: {
    backgroundColor: theme.accent,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  primaryBtnText: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 16,
    color: theme.textOnPaper,
    letterSpacing: 0.4,
  },
  secondaryBtn: {
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.stroke,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  secondaryBtnText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 15,
    color: theme.textPrimary,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  errorText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: theme.danger,
    lineHeight: 20,
  },
  resultBlock: {
    gap: 20,
    marginTop: 8,
  },
  successCard: {
    backgroundColor: theme.paper,
    borderRadius: 16,
    padding: 24,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 22,
    elevation: 8,
  },
  successLabel: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 26,
    color: theme.textOnPaper,
  },
  successLead: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: theme.textOnPaper,
    opacity: 0.88,
    marginBottom: 4,
  },
  metaRow: {
    gap: 4,
    marginTop: 6,
  },
  metaLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 11,
    color: theme.accentDim,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  metaValuePlain: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: theme.textOnPaper,
    lineHeight: 20,
  },
  notFoundCard: {
    backgroundColor: theme.surface,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: theme.stroke,
    gap: 12,
  },
  notFoundTitle: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 24,
    color: theme.textPrimary,
  },
  notFoundBody: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    lineHeight: 21,
    color: theme.textMuted,
  },
});
