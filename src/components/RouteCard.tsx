import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { formatDistance, formatDuration } from '../lib/geo';
import type { Route } from '../lib/types';

export function RouteCard({ route }: { route: Route }) {
  const author = route.profiles?.display_name || route.profiles?.username || 'Usuario';
  const date = new Date(route.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

  return (
    <Pressable style={styles.card} onPress={() => router.push(`/route/${route.id}`)}>
      <Pressable onPress={() => router.push(`/user/${route.owner_id}`)}>
        <Text style={styles.author}>
          {author} · <Text style={styles.muted}>{date}</Text>
        </Text>
      </Pressable>
      <Text style={styles.title}>{route.title}</Text>
      {route.description ? <Text style={styles.description} numberOfLines={2}>{route.description}</Text> : null}
      <View style={styles.statsRow}>
        <Stat label="Distancia" value={formatDistance(route.distance_m)} />
        <Stat label="Desnivel" value={`${Math.round(route.elevation_gain_m)} m`} />
        <Stat label="Tiempo" value={formatDuration(route.duration_s)} />
      </View>
    </Pressable>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginHorizontal: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E4ECE6' },
  author: { color: '#1F5E3B', fontWeight: '600', marginBottom: 6 },
  muted: { color: '#8A978D', fontWeight: '400' },
  title: { fontSize: 18, fontWeight: '700', color: '#1B2A1F', marginBottom: 4 },
  description: { color: '#4A5A4F', marginBottom: 10 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  stat: { alignItems: 'flex-start' },
  statValue: { fontSize: 16, fontWeight: '700', color: '#1B2A1F' },
  statLabel: { fontSize: 12, color: '#8A978D' },
});
