import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { Stat } from '../../components/RouteCard';
import { useAuth } from '../../context/AuthContext';
import { formatDistance, formatDuration } from '../../lib/geo';
import { supabase } from '../../lib/supabase';
import type { Point, Route } from '../../lib/types';

export default function RouteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [route, setRoute] = useState<Route | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('routes')
        .select('*, profiles!owner_id(username, display_name, avatar_url)')
        .eq('id', id)
        .single();
      if (error) Alert.alert('No se pudo cargar la ruta', error.message);
      setRoute((data as unknown as Route) ?? null);
      setLoading(false);
    })();
  }, [id]);

  async function remove() {
    Alert.alert('Eliminar ruta', 'Esta acción no se puede deshacer.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase.from('routes').delete().eq('id', id);
          if (error) return Alert.alert('Error', error.message);
          router.back();
        },
      },
    ]);
  }

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} />;
  if (!route) return <Text style={styles.empty}>Ruta no encontrada o no visible para ti.</Text>;

  const track: Point[] = route.track ?? [];
  const coords = track.map((p) => ({ latitude: p.lat, longitude: p.lng }));
  const first = coords[0];
  const last = coords[coords.length - 1];
  const isOwner = user?.id === route.owner_id;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Stack.Screen options={{ title: route.title }} />
      {coords.length > 1 && first ? (
        <MapView
          style={styles.map}
          initialRegion={{
            latitude: first.latitude,
            longitude: first.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
        >
          <Polyline coordinates={coords} strokeColor="#1F5E3B" strokeWidth={4} />
          <Marker coordinate={first} title="Inicio" pinColor="green" />
          <Marker coordinate={last} title="Final" pinColor="red" />
        </MapView>
      ) : null}

      <View style={styles.body}>
        <Text style={styles.title}>{route.title}</Text>
        <Text style={styles.author}>por @{route.profiles?.username ?? 'usuario'}</Text>
        {route.description ? <Text style={styles.description}>{route.description}</Text> : null}

        <View style={styles.statsRow}>
          <Stat label="Distancia" value={formatDistance(route.distance_m)} />
          <Stat label="Desnivel" value={`${Math.round(route.elevation_gain_m)} m`} />
          <Stat label="Tiempo" value={formatDuration(route.duration_s)} />
        </View>

        {isOwner && (
          <Pressable style={styles.delete} onPress={remove}>
            <Text style={styles.deleteText}>Eliminar ruta</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7FAF7' },
  map: { width: '100%', height: 280 },
  body: { padding: 20 },
  title: { fontSize: 24, fontWeight: '800', color: '#1B2A1F' },
  author: { color: '#1F5E3B', fontWeight: '600', marginTop: 4, marginBottom: 12 },
  description: { color: '#4A5A4F', fontSize: 16, lineHeight: 22, marginBottom: 16 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16 },
  delete: { marginTop: 24, padding: 12, alignItems: 'center' },
  deleteText: { color: '#B3261E', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#8A978D', marginTop: 48, paddingHorizontal: 32 },
});
