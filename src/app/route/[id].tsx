import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { Stat } from '../../components/RouteCard';
import { useAuth } from '../../context/AuthContext';
import { formatDistance, formatDuration } from '../../lib/geo';
import { supabase } from '../../lib/supabase';
import type { Point, Route } from '../../lib/types';

type Comment = {
  id: string;
  body: string;
  user_id: string;
  created_at: string;
  profiles?: { username: string } | null;
};

export default function RouteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const [route, setRoute] = useState<Route | null>(null);
  const [loading, setLoading] = useState(true);
  const [likeCount, setLikeCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [sending, setSending] = useState(false);

  const loadSocial = useCallback(async () => {
    if (!id || !user) return;
    const [{ count }, { data: mine }, { data: list }] = await Promise.all([
      supabase.from('route_likes').select('route_id', { count: 'exact', head: true }).eq('route_id', id),
      supabase.from('route_likes').select('route_id').eq('route_id', id).eq('user_id', user.id).maybeSingle(),
      supabase
        .from('route_comments')
        .select('id, body, user_id, created_at, profiles!user_id(username)')
        .eq('route_id', id)
        .order('created_at', { ascending: true }),
    ]);
    setLikeCount(count ?? 0);
    setLiked(!!mine);
    setComments((list as unknown as Comment[]) ?? []);
  }, [id, user]);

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
    loadSocial();
  }, [id, loadSocial]);

  async function toggleLike() {
    if (!user || !id) return;
    const { error } = liked
      ? await supabase.from('route_likes').delete().eq('route_id', id).eq('user_id', user.id)
      : await supabase.from('route_likes').insert({ route_id: id, user_id: user.id });
    if (error) return Alert.alert('No se pudo actualizar', error.message);
    setLiked(!liked);
    setLikeCount((c) => c + (liked ? -1 : 1));
  }

  async function sendComment() {
    const body = newComment.trim();
    if (!body || !user || !id) return;
    setSending(true);
    const { error } = await supabase.from('route_comments').insert({ route_id: id, user_id: user.id, body });
    setSending(false);
    if (error) return Alert.alert('No se pudo enviar', error.message);
    setNewComment('');
    loadSocial();
  }

  async function deleteComment(commentId: string) {
    const { error } = await supabase.from('route_comments').delete().eq('id', commentId);
    if (error) return Alert.alert('No se pudo eliminar', error.message);
    loadSocial();
  }

  async function removeRoute() {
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

        <Pressable style={[styles.likeButton, liked && styles.likeButtonActive]} onPress={toggleLike}>
          <Text style={[styles.likeText, liked && styles.likeTextActive]}>
            {liked ? '❤️ Te gusta' : '🤍 Me gusta'} · {likeCount}
          </Text>
        </Pressable>

        <Text style={styles.section}>Comentarios ({comments.length})</Text>
        {comments.length === 0 ? <Text style={styles.muted}>Sé el primero en comentar.</Text> : null}
        {comments.map((c) => (
          <View key={c.id} style={styles.comment}>
            <Text style={styles.commentAuthor}>
              @{c.profiles?.username ?? 'usuario'}{' '}
              <Text style={styles.muted}>
                · {new Date(c.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
              </Text>
            </Text>
            <Text style={styles.commentBody}>{c.body}</Text>
            {c.user_id === user?.id ? (
              <Pressable onPress={() => deleteComment(c.id)}>
                <Text style={styles.deleteSmall}>Eliminar</Text>
              </Pressable>
            ) : null}
          </View>
        ))}

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Escribe un comentario…"
            value={newComment}
            onChangeText={setNewComment}
            maxLength={500}
            multiline
          />
          <Pressable style={[styles.send, (sending || !newComment.trim()) && styles.disabled]} onPress={sendComment} disabled={sending || !newComment.trim()}>
            <Text style={styles.sendText}>Enviar</Text>
          </Pressable>
        </View>

        {isOwner && (
          <Pressable style={styles.delete} onPress={removeRoute}>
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
  likeButton: { alignSelf: 'flex-start', borderWidth: 1, borderColor: '#D5DED7', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fff', marginBottom: 8 },
  likeButtonActive: { backgroundColor: '#E4ECE6', borderColor: '#1F5E3B' },
  likeText: { color: '#55655A', fontWeight: '600' },
  likeTextActive: { color: '#1F5E3B' },
  section: { fontSize: 18, fontWeight: '700', color: '#1B2A1F', marginTop: 20, marginBottom: 12 },
  muted: { color: '#8A978D' },
  comment: { backgroundColor: '#fff', borderRadius: 10, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#E4ECE6' },
  commentAuthor: { color: '#1F5E3B', fontWeight: '600', marginBottom: 4 },
  commentBody: { color: '#1B2A1F', fontSize: 15 },
  deleteSmall: { color: '#B3261E', marginTop: 6, fontSize: 13 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 12, gap: 8 },
  input: { flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#D5DED7', borderRadius: 10, padding: 10, fontSize: 15, maxHeight: 120 },
  send: { backgroundColor: '#1F5E3B', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12 },
  sendText: { color: '#fff', fontWeight: '700' },
  disabled: { opacity: 0.5 },
  delete: { marginTop: 24, padding: 12, alignItems: 'center' },
  deleteText: { color: '#B3261E', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#8A978D', marginTop: 48, paddingHorizontal: 32 },
});
