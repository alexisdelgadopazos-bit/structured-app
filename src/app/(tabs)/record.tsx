import * as DocumentPicker from 'expo-document-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Stat } from '../../components/RouteCard';
import { useAuth } from '../../context/AuthContext';
import { parseGpx } from '../../lib/gpx';
import { computeStats, formatDistance, formatDuration } from '../../lib/geo';
import { supabase } from '../../lib/supabase';
import type { Point, Visibility } from '../../lib/types';

type Phase = 'idle' | 'recording' | 'review';

const VISIBILITY_OPTIONS: { value: Visibility; label: string }[] = [
  { value: 'public', label: 'Pública' },
  { value: 'followers', label: 'Seguidores' },
  { value: 'private', label: 'Privada' },
];

export default function RecordScreen() {
  const { user } = useAuth();
  const [phase, setPhase] = useState<Phase>('idle');
  const [points, setPoints] = useState<Point[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [saving, setSaving] = useState(false);
  const subscription = useRef<Location.LocationSubscription | null>(null);
  const startedAt = useRef<number>(0);

  // Limpieza del GPS si la pantalla se cierra mientras se graba
  useEffect(() => () => subscription.current?.remove(), []);

  // Cronómetro simple mientras se graba
  useEffect(() => {
    if (phase !== 'recording') return;
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [phase]);

  const stats = computeStats(points);

  async function startRecording() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso necesario', 'Activa la ubicación para Sendero en los ajustes del móvil.');
      return;
    }
    setPoints([]);
    setElapsed(0);
    startedAt.current = Date.now();
    subscription.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5, timeInterval: 2000 },
      (loc) => {
        const point: Point = {
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
          ele: loc.coords.altitude ?? null,
          t: loc.timestamp,
        };
        setPoints((prev) => [...prev, point]);
      },
    );
    setPhase('recording');
  }

  function stopRecording() {
    subscription.current?.remove();
    subscription.current = null;
    setPhase('review');
  }

  async function importGpx() {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/gpx+xml', 'application/xml', 'text/xml', '*/*'], copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.[0]) return;
    try {
      const xml = await (await fetch(result.assets[0].uri)).text();
      const parsed = parseGpx(xml);
      setPoints(parsed.points);
      setElapsed(computeStats(parsed.points).duration_s);
      if (parsed.name && !title) setTitle(parsed.name);
      setPhase('review');
    } catch (e) {
      Alert.alert('No se pudo importar', e instanceof Error ? e.message : 'Archivo no válido');
    }
  }

  function discard() {
    setPoints([]);
    setElapsed(0);
    setTitle('');
    setDescription('');
    setPhase('idle');
  }

  async function save() {
    if (!user) return;
    if (!title.trim()) {
      Alert.alert('Falta el título', 'Ponle un nombre a la ruta antes de guardarla.');
      return;
    }
    if (points.length < 2) {
      Alert.alert('Ruta vacía', 'No hay suficientes puntos GPS para guardar.');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('routes').insert({
      owner_id: user.id,
      title: title.trim(),
      description: description.trim() || null,
      kind: 'recorded',
      visibility,
      distance_m: stats.distance_m,
      elevation_gain_m: stats.elevation_gain_m,
      duration_s: stats.duration_s,
      start_lat: points[0].lat,
      start_lng: points[0].lng,
      track: points,
    });
    setSaving(false);
    if (error) {
      Alert.alert('Error al guardar', error.message);
      return;
    }
    discard();
    router.navigate('/');
  }

  if (phase === 'review') {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Guardar ruta</Text>
        <View style={styles.statsRow}>
          <Stat label="Distancia" value={formatDistance(stats.distance_m)} />
          <Stat label="Desnivel" value={`${stats.elevation_gain_m} m`} />
          <Stat label="Tiempo" value={formatDuration(elapsed)} />
        </View>

        <TextInput style={styles.input} placeholder="Título de la ruta" value={title} onChangeText={setTitle} />
        <TextInput
          style={[styles.input, styles.multiline]}
          placeholder="Descripción, consejos, estado del camino…"
          multiline
          value={description}
          onChangeText={setDescription}
        />

        <Text style={styles.label}>Quién puede verla</Text>
        <View style={styles.segmented}>
          {VISIBILITY_OPTIONS.map((opt) => (
            <Pressable
              key={opt.value}
              style={[styles.segment, visibility === opt.value && styles.segmentActive]}
              onPress={() => setVisibility(opt.value)}
            >
              <Text style={[styles.segmentText, visibility === opt.value && styles.segmentTextActive]}>{opt.label}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable style={[styles.primary, saving && styles.disabled]} onPress={save} disabled={saving}>
          <Text style={styles.primaryText}>{saving ? 'Guardando…' : 'Publicar ruta'}</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={discard}>
          <Text style={styles.secondaryText}>Descartar</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.center}>
        <Text style={styles.bigTimer}>{formatDuration(elapsed)}</Text>
        <Text style={styles.muted}>
          {phase === 'recording' ? `${formatDistance(stats.distance_m)} · ${stats.elevation_gain_m} m desnivel` : 'Listo para salir'}
        </Text>
      </View>

      {phase === 'idle' ? (
        <>
          <Pressable style={styles.primary} onPress={startRecording}>
            <Text style={styles.primaryText}>Empezar ruta</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={importGpx}>
            <Text style={styles.secondaryText}>Importar archivo GPX</Text>
          </Pressable>
        </>
      ) : (
        <Pressable style={styles.stop} onPress={stopRecording}>
          <Text style={styles.primaryText}>Terminar ruta</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7FAF7' },
  content: { padding: 20, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bigTimer: { fontSize: 56, fontWeight: '800', color: '#1B2A1F', fontVariant: ['tabular-nums'] },
  muted: { color: '#8A978D', fontSize: 15, marginTop: 8 },
  heading: { fontSize: 24, fontWeight: '800', color: '#1B2A1F', marginBottom: 16 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D5DED7', borderRadius: 10, padding: 12, fontSize: 16, marginBottom: 12 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  label: { color: '#55655A', fontWeight: '600', marginBottom: 8, marginTop: 4 },
  segmented: { flexDirection: 'row', backgroundColor: '#E4ECE6', borderRadius: 10, padding: 4, marginBottom: 24 },
  segment: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segmentActive: { backgroundColor: '#fff' },
  segmentText: { color: '#55655A', fontWeight: '600' },
  segmentTextActive: { color: '#1F5E3B' },
  primary: { backgroundColor: '#1F5E3B', borderRadius: 12, padding: 16, alignItems: 'center', margin: 20 },
  stop: { backgroundColor: '#B3261E', borderRadius: 12, padding: 16, alignItems: 'center', margin: 20 },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondary: { padding: 16, alignItems: 'center', marginHorizontal: 20 },
  secondaryText: { color: '#1F5E3B', fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.6 },
});
