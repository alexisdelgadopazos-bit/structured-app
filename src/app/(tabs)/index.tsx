import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { RouteCard } from '../../components/RouteCard';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { ROUTE_LIST_COLUMNS, type Route } from '../../lib/types';

type Tab = 'discover' | 'following';

export default function FeedScreen() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('discover');
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('routes')
      .select(ROUTE_LIST_COLUMNS)
      .order('created_at', { ascending: false })
      .limit(50);

    if (tab === 'following' && user) {
      const { data: follows } = await supabase.from('follows').select('following_id').eq('follower_id', user.id);
      const ids = (follows ?? []).map((f) => f.following_id);
      if (ids.length === 0) {
        setRoutes([]);
        setLoading(false);
        return;
      }
      query = query.in('owner_id', ids);
    } else {
      query = query.eq('visibility', 'public');
    }

    const { data, error } = await query;
    if (error) console.warn(error.message);
    setRoutes((data as unknown as Route[]) ?? []);
    setLoading(false);
  }, [tab, user]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        <TabButton label="Descubrir" active={tab === 'discover'} onPress={() => setTab('discover')} />
        <TabButton label="Siguiendo" active={tab === 'following'} onPress={() => setTab('following')} />
      </View>

      {loading && routes.length === 0 ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={routes}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <RouteCard route={item} />}
          contentContainerStyle={{ paddingTop: 12, paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>
              {tab === 'following'
                ? 'Sigue a otros senderistas para ver sus rutas aquí.'
                : 'Todavía no hay rutas públicas. ¡Sé el primero en grabar una!'}
            </Text>
          }
        />
      )}
    </View>
  );
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.tabButton, active && styles.tabButtonActive]} onPress={onPress}>
      <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7FAF7' },
  tabs: { flexDirection: 'row', margin: 16, backgroundColor: '#E4ECE6', borderRadius: 10, padding: 4 },
  tabButton: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  tabButtonActive: { backgroundColor: '#fff' },
  tabText: { color: '#55655A', fontWeight: '600' },
  tabTextActive: { color: '#1F5E3B' },
  empty: { textAlign: 'center', color: '#8A978D', marginTop: 48, paddingHorizontal: 32 },
});
