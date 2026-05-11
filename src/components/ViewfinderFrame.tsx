import { StyleSheet, View } from 'react-native';

import { theme } from '../theme';

const CORNER_SIZE = 40;
const STROKE = 2;

/** Moldura tipo contato fotográfico — só traços nos cantos, sem ocupar o centro. */
export function ViewfinderFrame() {
  const c = theme.accent;
  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={[styles.corner, { top: '11%', left: '6%', borderTopWidth: STROKE, borderLeftWidth: STROKE, borderColor: c, width: CORNER_SIZE, height: CORNER_SIZE }]} />
      <View style={[styles.corner, { top: '11%', right: '6%', borderTopWidth: STROKE, borderRightWidth: STROKE, borderColor: c, width: CORNER_SIZE, height: CORNER_SIZE }]} />
      <View style={[styles.corner, { bottom: '24%', left: '6%', borderBottomWidth: STROKE, borderLeftWidth: STROKE, borderColor: c, width: CORNER_SIZE, height: CORNER_SIZE }]} />
      <View style={[styles.corner, { bottom: '24%', right: '6%', borderBottomWidth: STROKE, borderRightWidth: STROKE, borderColor: c, width: CORNER_SIZE, height: CORNER_SIZE }]} />
      <View style={styles.reticle}>
        <View style={[styles.dot, { backgroundColor: c }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFillObject,
  },
  corner: {
    position: 'absolute',
    borderRadius: 2,
  },
  reticle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -5,
    marginLeft: -5,
    width: 10,
    height: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 1,
    opacity: 0.85,
  },
});
