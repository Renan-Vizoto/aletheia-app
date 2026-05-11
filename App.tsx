import { Fraunces_600SemiBold, useFonts as useFrauncesFonts } from '@expo-google-fonts/fraunces';
import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  useFonts as useOutfitFonts,
} from '@expo-google-fonts/outfit';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { certifyImage, CertificateResponse, pingHealth } from './src/api/certify';
import { ViewfinderFrame } from './src/components/ViewfinderFrame';
import { VerifyScreen } from './src/screens/VerifyScreen';
import { getApiBaseUrl, getOrCreateRegistrantId, saveApiBaseUrl } from './src/settings';
import { savePhotoToGallery } from './src/lib/savePhotoToGallery';
import { theme } from './src/theme';

type Step = 'camera' | 'review' | 'success';
type TabId = 'certify' | 'verify';

function truncateHash(hex: string): string {
  if (hex.length <= 20) return hex;
  return `${hex.slice(0, 14)}…${hex.slice(-10)}`;
}

function BottomTabs({
  active,
  onChange,
  insetBottom,
}: {
  active: TabId;
  onChange: (t: TabId) => void;
  insetBottom: number;
}) {
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insetBottom, 10) }]}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: active === 'certify' }}
        onPress={() => onChange('certify')}
        style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
      >
        <Text style={[styles.tabLabel, active === 'certify' && styles.tabLabelActive]}>Registrar</Text>
        {active === 'certify' ? <View style={styles.tabIndicator} /> : <View style={styles.tabIndicatorSpacer} />}
      </Pressable>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: active === 'verify' }}
        onPress={() => onChange('verify')}
        style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
      >
        <Text style={[styles.tabLabel, active === 'verify' && styles.tabLabelActive]}>Verificar</Text>
        {active === 'verify' ? <View style={styles.tabIndicator} /> : <View style={styles.tabIndicatorSpacer} />}
      </Pressable>
    </View>
  );
}

function MainScreen() {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const [step, setStep] = useState<Step>('camera');
  const [cameraReady, setCameraReady] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [registrantId, setRegistrantId] = useState('');

  const [uploading, setUploading] = useState(false);
  const [cert, setCert] = useState<CertificateResponse | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [pingBusy, setPingBusy] = useState(false);
  const [pingMessage, setPingMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('certify');

  useEffect(() => {
    (async () => {
      const [url, rid] = await Promise.all([getApiBaseUrl(), getOrCreateRegistrantId()]);
      setApiBaseUrl(url);
      setRegistrantId(rid);
    })();
  }, []);

  const openSettings = useCallback(() => {
    setUrlDraft(apiBaseUrl);
    setPingMessage(null);
    setSettingsOpen(true);
  }, [apiBaseUrl]);

  const testConnection = useCallback(async () => {
    const target = urlDraft.trim() || apiBaseUrl;
    setPingMessage(null);
    setPingBusy(true);
    try {
      await pingHealth(target);
      setPingMessage('Conexão OK — o servidor respondeu em /health.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setPingMessage(e instanceof Error ? e.message : String(e));
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPingBusy(false);
    }
  }, [urlDraft, apiBaseUrl]);

  const saveSettings = useCallback(async () => {
    const next = urlDraft.trim().replace(/\/$/, '');
    await saveApiBaseUrl(next);
    setApiBaseUrl(next);
    setSettingsOpen(false);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [urlDraft]);

  const onShutter = useCallback(async () => {
    if (!cameraRef.current || !cameraReady || capturing) return;
    setCapturing(true);
    setActionError(null);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.88,
        imageType: 'jpg',
      });
      if (photo?.uri) {
        setPhotoUri(photo.uri);
        setStep('review');
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Não foi possível capturar.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setCapturing(false);
    }
  }, [cameraReady, capturing]);

  const onRegister = useCallback(async () => {
    if (!photoUri || !apiBaseUrl) return;
    setUploading(true);
    setActionError(null);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const uriToKeep = photoUri;
      const result = await certifyImage(apiBaseUrl, photoUri, registrantId);
      setCert(result);
      setStep('success');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      void savePhotoToGallery(uriToKeep).then((saveResult) => {
        if (saveResult === 'denied') {
          Alert.alert(
            'Salvar na galeria',
            'O registro deu certo. Para guardar uma cópia da foto no rolo do celular, permita o acesso quando o sistema perguntar.',
            [{ text: 'Entendi' }],
          );
        } else if (saveResult === 'failed') {
          Alert.alert(
            'Salvar na galeria',
            'O registro deu certo, mas não conseguimos salvar a cópia da foto na galeria. Você pode tentar de novo em Configurações do telefone se quiser dar permissão.',
            [{ text: 'Entendi' }],
          );
        }
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Falha ao registrar.';
      setActionError(msg);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setUploading(false);
    }
  }, [apiBaseUrl, photoUri, registrantId]);

  const resetCapture = useCallback(() => {
    setStep('camera');
    setPhotoUri(null);
    setCert(null);
    setActionError(null);
  }, []);

  const [frauncesLoaded] = useFrauncesFonts({ Fraunces_600SemiBold });
  const [outfitLoaded] = useOutfitFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
  });

  if (!frauncesLoaded || !outfitLoaded) {
    return (
      <View style={[styles.boot, { paddingTop: insets.top }]}>
        <ActivityIndicator color={theme.accent} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="light" />

      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <Text style={styles.brand}>Aletheia</Text>
        <Pressable
          accessibilityLabel="Configurar endereço da API"
          onPress={openSettings}
          style={({ pressed }) => [styles.settingsHit, pressed && styles.pressed]}
        >
          <Text style={styles.settingsGlyph}>⚙</Text>
        </Pressable>
      </View>

      <View style={styles.body}>
        {tab === 'verify' ? (
          <VerifyScreen apiBaseUrl={apiBaseUrl} />
        ) : !permission ? (
          <View style={styles.permissionLoading}>
            <ActivityIndicator color={theme.accent} size="large" />
          </View>
        ) : !permission.granted ? (
          <View style={styles.permissionBox}>
            <Text style={styles.permissionTitle}>Câmera necessária</Text>
            <Text style={styles.permissionText}>
              O registro só acontece no instante da foto. Não usamos galeria nesta aba — só enviamos a captura atual
              para certificação.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={() => void requestPermission()}>
              <Text style={styles.primaryBtnText}>Permitir câmera</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {step === 'camera' && (
              <View style={styles.cameraColumn}>
                <View style={styles.cameraStage}>
                  <CameraView
                    ref={cameraRef}
                    style={StyleSheet.absoluteFill}
                    facing="back"
                    mode="picture"
                    onCameraReady={() => setCameraReady(true)}
                  />
                  <View style={styles.vignette} pointerEvents="none" />
                  <ViewfinderFrame />
                  {capturing && (
                    <View style={styles.capturingOverlay}>
                      <ActivityIndicator size="large" color={theme.paper} />
                    </View>
                  )}
                </View>
                <View style={styles.bottomBar}>
                  <Text style={styles.hint}>Toque para capturar · só no momento da foto</Text>
                  <Pressable
                    accessibilityLabel="Tirar foto"
                    disabled={!cameraReady || capturing}
                    onPress={() => void onShutter()}
                    style={({ pressed }) => [styles.shutterOuter, pressed && styles.shutterPressed]}
                  >
                    <View style={styles.shutterInner} />
                  </Pressable>
                </View>
              </View>
            )}

            {step === 'review' && photoUri && (
              <View style={styles.review}>
                <Image source={{ uri: photoUri }} style={styles.previewImage} resizeMode="cover" />
                <View style={[styles.reviewFooter, { paddingBottom: Math.max(insets.bottom, 24) }]}>
                  {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}
                  <Text style={styles.reviewTitle}>Registrar esta captura?</Text>
                  <Text style={styles.reviewSub}>Será enviada à API e ancorada conforme o protocolo do projeto.</Text>
                  <View style={styles.row}>
                    <Pressable
                      style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                      onPress={resetCapture}
                      disabled={uploading}
                    >
                      <Text style={styles.secondaryBtnText}>Tirar de novo</Text>
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [styles.primaryBtn, styles.flex, pressed && styles.pressed]}
                      onPress={() => void onRegister()}
                      disabled={uploading}
                    >
                      {uploading ? (
                        <ActivityIndicator color={theme.textOnPaper} />
                      ) : (
                        <Text style={styles.primaryBtnText}>Registrar</Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              </View>
            )}

            {step === 'success' && cert && (
              <View style={styles.successWrap}>
                <View style={styles.successCard}>
                  <Text style={styles.successLabel}>Registrado</Text>
                  <Text style={styles.successHash} selectable>
                    {truncateHash(cert.content_hash)}
                  </Text>
                  <View style={styles.successRow}>
                    <Text style={styles.successMetaLabel}>Transação</Text>
                    <Text style={styles.successMeta} numberOfLines={1} selectable>
                      {truncateHash(cert.tx_hash)}
                    </Text>
                  </View>
                  <Text style={styles.successDate}>
                    {new Date(cert.created_at).toLocaleString('pt-BR', {
                      dateStyle: 'short',
                      timeStyle: 'medium',
                    })}
                  </Text>
                </View>
                <Pressable style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]} onPress={resetCapture}>
                  <Text style={styles.primaryBtnText}>Nova captura</Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </View>

      {!(tab === 'certify' && step === 'review') ? (
        <BottomTabs active={tab} onChange={setTab} insetBottom={insets.bottom} />
      ) : null}

      <Modal
        visible={settingsOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setSettingsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Endereço da API</Text>
            <Text style={styles.modalHelp}>
              No celular físico use o IP do seu PC na Wi‑Fi, ex.: http://192.168.0.12:8080 — com o Docker do
              projeto rodando.
            </Text>
            <TextInput
              value={urlDraft}
              onChangeText={setUrlDraft}
              placeholder="http://192.168.x.x:8080"
              placeholderTextColor={theme.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              style={styles.input}
            />
            <Pressable
              style={({ pressed }) => [styles.testBtn, pressed && styles.pressed]}
              onPress={() => void testConnection()}
              disabled={pingBusy}
            >
              {pingBusy ? (
                <ActivityIndicator color={theme.accent} size="small" />
              ) : (
                <Text style={styles.testBtnText}>Testar conexão (/health)</Text>
              )}
            </Pressable>
            {pingMessage ? (
              <Text
                style={[
                  styles.pingFeedback,
                  pingMessage.startsWith('Conexão OK') ? styles.pingOk : styles.pingErr,
                ]}
              >
                {pingMessage}
              </Text>
            ) : null}
            <View style={styles.modalRow}>
              <Pressable style={styles.secondaryBtn} onPress={() => setSettingsOpen(false)}>
                <Text style={styles.secondaryBtnText}>Cancelar</Text>
              </Pressable>
              <Pressable style={[styles.primaryBtn, styles.flex]} onPress={() => void saveSettings()}>
                <Text style={styles.primaryBtnText}>Salvar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safe: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  permissionLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraColumn: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#000',
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: theme.stroke,
    backgroundColor: theme.bgElevated,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 4,
  },
  tabLabel: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: theme.textMuted,
    marginBottom: 8,
  },
  tabLabelActive: {
    color: theme.accent,
  },
  tabIndicator: {
    width: 28,
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.accent,
  },
  tabIndicatorSpacer: {
    height: 3,
    width: 28,
    opacity: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingBottom: 10,
    zIndex: 20,
    backgroundColor: theme.bg,
  },
  brand: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 26,
    color: theme.textPrimary,
    letterSpacing: 0.5,
  },
  settingsGlyph: {
    fontSize: 22,
    color: theme.accent,
    opacity: 0.9,
  },
  settingsHit: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  cameraStage: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#000',
    position: 'relative',
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.25)',
  },
  bottomBar: {
    alignItems: 'center',
    backgroundColor: 'rgba(12,14,20,0.92)',
    paddingTop: 16,
    paddingBottom: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(196,165,116,0.12)',
  },
  hint: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: theme.textMuted,
    letterSpacing: 0.3,
  },
  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 3,
    borderColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    backgroundColor: 'rgba(20,24,34,0.5)',
  },
  shutterPressed: {
    borderColor: theme.paper,
    backgroundColor: 'rgba(196,165,116,0.18)',
  },
  shutterInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: theme.paper,
    opacity: 0.94,
  },
  capturingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionBox: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 16,
  },
  permissionTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 22,
    color: theme.textPrimary,
  },
  permissionText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: theme.textMuted,
  },
  review: {
    flex: 1,
  },
  previewImage: {
    flex: 1,
    width: '100%',
    backgroundColor: '#000',
  },
  reviewFooter: {
    paddingHorizontal: 22,
    paddingTop: 20,
    gap: 12,
    backgroundColor: theme.bg,
  },
  reviewTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 18,
    color: theme.textPrimary,
  },
  reviewSub: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: theme.textMuted,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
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
  errorText: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: theme.danger,
    marginBottom: 4,
  },
  successWrap: {
    flex: 1,
    paddingHorizontal: 22,
    justifyContent: 'center',
    gap: 24,
  },
  successCard: {
    backgroundColor: theme.paper,
    borderRadius: 16,
    padding: 24,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 8,
  },
  successLabel: {
    fontFamily: 'Fraunces_600SemiBold',
    fontSize: 28,
    color: theme.textOnPaper,
  },
  successHash: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 15,
    color: theme.textOnPaper,
    letterSpacing: 0.5,
  },
  successRow: {
    marginTop: 8,
    gap: 4,
  },
  successMetaLabel: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: theme.accentDim,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  successMeta: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 13,
    color: theme.textOnPaper,
    opacity: 0.92,
  },
  successDate: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    color: theme.accentDim,
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    backgroundColor: theme.bgElevated,
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: theme.stroke,
    gap: 14,
  },
  modalTitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 18,
    color: theme.textPrimary,
  },
  modalHelp: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    lineHeight: 19,
    color: theme.textMuted,
  },
  input: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 15,
    color: theme.textPrimary,
    backgroundColor: theme.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.stroke,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  modalRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  testBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.accentDim,
    minHeight: 44,
  },
  testBtnText: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 14,
    color: theme.accent,
  },
  pingFeedback: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  pingOk: {
    color: theme.accent,
  },
  pingErr: {
    color: theme.danger,
  },
});
