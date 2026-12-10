import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { RouteCard, Stat } from '../../components/RouteCard';
import { useAuth } from '../../context/AuthContext';
import { formatDistance } from '../../lib/geo';
import { supabase } from '../../lib/supabase';
import { ROUTE_LIST_COLUMNS, type Profile, type Route } from '../../lib/types';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [{ data: p }, { data: r }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('routes').select(ROUTE_LIST_COLUMNS).eq('owner_id', user.id).order('created_at', { ascending: false }),
    ]);
    setProfile(p as Profile | null);
    setRoutes((r as unknown as Route[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const totalDistance = routes.reduce((sum, r) => sum + r.distance_m, 0);
  const totalGain = routes.reduce((sum, r) => sum + r.elevation_gain_m, 0);

  async function confirmSignOut() {
    try {
      await signOut();
    } catch (e) {
      Alert.alert('No se pudo cerrar sesión', e instanceof Error ? e.message : 'Error');
    }
  }

  if (loading && !profile) return <ActivityIndicator style={{ marginTop: 40 }} />;

  return (
    <FlatList
      style={styles.container}
      data={routes}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <RouteCard route={item} />}
      contentContainerStyle={{ paddingBottom: 32 }}
      onRefresh={load}
      refreshing={loading}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.name}>{profile?.display_name || profile?.username}</Text>
          <Text style={styles.username}>@{profile?.username}</Text>
          {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          <View style={styles.statsRow}>
            <Stat label="Rutas" value={String(routes.length)} />
            <Stat label="Distancia total" value={formatDistance(totalDistance)} />
            <Stat label="Desnivel total" value={`${Math.round(totalGain)} m`} />
          </View>
          <Pressable style={styles.logout} onPress={confirmSignOut}>
            <Text style={styles.logoutText}>Cerrar sesión</Text>
          </Pressable>
          <Text style={styles.section}>Mis rutas</Text>
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>Aún no tienes rutas. Graba la primera desde la pestaña Grabar.</Text>}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7FAF7' },
  header: { padding: 20 },
  name: { fontSize: 24, fontWeight: '800', color: '#1B2A1F' },
  username: { color: '#8A978D', marginBottom: 8 },
  bio: { color: '#4A5A4F', marginBottom: 16 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16 },
  logout: { alignSelf: 'flex-start', paddingVertical: 8 },
  logoutText: { color: '#B3261E', fontWeight: '600' },
  section: { fontSize: 18, fontWeight: '700', color: '#1B2A1F', marginTop: 16, marginBottom: 12 },
  empty: { textAlign: 'center', color: '#8A978D', marginTop: 24, paddingHorizontal: 32 },
});
