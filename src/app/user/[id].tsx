import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { RouteCard, Stat } from '../../components/RouteCard';
import { useAuth } from '../../context/AuthContext';
import { formatDistance } from '../../lib/geo';
import { supabase } from '../../lib/supabase';
import { ROUTE_LIST_COLUMNS, type Profile, type Route } from '../../lib/types';

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const isMe = user?.id === id;

  const load = useCallback(async () => {
    if (!user || !id) return;
    setLoading(true);
    const [{ data: p }, { data: r }, { data: f }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      supabase.from('routes').select(ROUTE_LIST_COLUMNS).eq('owner_id', id).order('created_at', { ascending: false }),
      supabase.from('follows').select('follower_id').eq('follower_id', user.id).eq('following_id', id).maybeSingle(),
    ]);
    setProfile(p as Profile | null);
    setRoutes((r as unknown as Route[]) ?? []);
    setFollowing(!!f);
    setLoading(false);
  }, [id, user]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleFollow() {
    if (!user || !id) return;
    const { error } = following
      ? await supabase.from('follows').delete().eq('follower_id', user.id).eq('following_id', id)
      : await supabase.from('follows').insert({ follower_id: user.id, following_id: id });
    if (error) {
      Alert.alert('No se pudo actualizar', error.message);
      return;
    }
    setFollowing(!following);
  }

  if (loading && !profile) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const totalDistance = routes.reduce((sum, r) => sum + r.distance_m, 0);

  return (
    <>
      <Stack.Screen options={{ title: profile ? `@${profile.username}` : 'Perfil' }} />
      <FlatList
        style={styles.container}
        data={routes}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <RouteCard route={item} />}
        contentContainerStyle={{ paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.name}>{profile?.display_name || profile?.username}</Text>
            <Text style={styles.username}>@{profile?.username}</Text>
            {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
            <View style={styles.statsRow}>
              <Stat label="Rutas" value={String(routes.length)} />
              <Stat label="Distancia total" value={formatDistance(totalDistance)} />
            </View>
            {!isMe && (
              <Pressable style={[styles.followButton, following && styles.following]} onPress={toggleFollow}>
                <Text style={[styles.followText, following && styles.followingText]}>
                  {following ? 'Siguiendo' : 'Seguir'}
                </Text>
              </Pressable>
            )}
            <Text style={styles.section}>Rutas</Text>
          </View>
        }
        ListEmptyComponent={<Text style={styles.empty}>Este senderista aún no ha publicado rutas visibles.</Text>}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7FAF7' },
  header: { padding: 20 },
  name: { fontSize: 24, fontWeight: '800', color: '#1B2A1F' },
  username: { color: '#8A978D', marginBottom: 8 },
  bio: { color: '#4A5A4F', marginBottom: 12 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16 },
  followButton: { backgroundColor: '#1F5E3B', borderRadius: 10, padding: 12, alignItems: 'center', marginBottom: 8 },
  following: { backgroundColor: '#E4ECE6' },
  followText: { color: '#fff', fontWeight: '700' },
  followingText: { color: '#1F5E3B' },
  section: { fontSize: 18, fontWeight: '700', color: '#1B2A1F', marginTop: 16, marginBottom: 12 },
  empty: { textAlign: 'center', color: '#8A978D', marginTop: 24, paddingHorizontal: 32 },
});
