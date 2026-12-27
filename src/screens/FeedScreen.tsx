import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  Pressable,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Post = {
  id: number;
  user_id: string;
  media_path: string;
  media_type: 'image' | 'video';
  caption: string | null;
  created_at: string;
  profiles: { display_name: string; avatar: string } | null;
  likes: { user_id: string }[];
  url?: string;
};

const MAX_VIDEO_S = 20;
const MAX_BYTES = 50 * 1024 * 1024;

export default function FeedScreen({ userId }: { userId: string }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [caption, setCaption] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('posts')
      .select('id,user_id,media_path,media_type,caption,created_at,profiles(display_name,avatar),likes(user_id)')
      .order('created_at', { ascending: false })
      .limit(30);
    const list = (data as unknown as Post[]) ?? [];
    if (list.length) {
      const { data: signed } = await supabase.storage
        .from('media')
        .createSignedUrls(list.map((p) => p.media_path), 60 * 60);
      signed?.forEach((s, i) => (list[i].url = s.signedUrl ?? undefined));
    }
    setPosts(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function pick(camera: boolean) {
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images', 'videos'],
      quality: 0.6,
      videoMaxDuration: MAX_VIDEO_S,
    };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const res = camera
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    if (a.type === 'video' && a.duration && a.duration / 1000 > MAX_VIDEO_S + 1) {
      Alert.alert('Te lang', `Video's mogen maximaal ${MAX_VIDEO_S} seconden zijn.`);
      return;
    }
    if (a.fileSize && a.fileSize > MAX_BYTES) {
      Alert.alert('Te groot', 'Dit bestand is groter dan 50 MB.');
      return;
    }
    setPicked(a);
  }

  async function upload() {
    if (!picked) return;
    setUploading(true);
    try {
      const isVideo = picked.type === 'video';
      const ext = picked.uri.split('.').pop()?.toLowerCase() ?? (isVideo ? 'mp4' : 'jpg');
      const path = `${userId}/${Date.now()}.${ext}`;
      const body = await fetch(picked.uri).then((r) => r.arrayBuffer());
      const { error: upErr } = await supabase.storage.from('media').upload(path, body, {
        contentType: picked.mimeType ?? (isVideo ? 'video/mp4' : 'image/jpeg'),
      });
      if (upErr) throw upErr;
      const { error } = await supabase.from('posts').insert({
        user_id: userId,
        media_path: path,
        media_type: isVideo ? 'video' : 'image',
        caption: caption.trim() || null,
      });
      if (error) throw error;
      setPicked(null);
      setCaption('');
      load();
    } catch (e: any) {
      Alert.alert('Uploaden mislukt', e?.message ?? 'Probeer opnieuw');
    } finally {
      setUploading(false);
    }
  }

  async function toggleLike(p: Post) {
    const liked = p.likes.some((l) => l.user_id === userId);
    if (liked) await supabase.from('likes').delete().match({ post_id: p.id, user_id: userId });
    else await supabase.from('likes').insert({ post_id: p.id, user_id: userId });
    load();
  }

  async function remove(p: Post) {
    Alert.alert('Verwijderen?', 'Deze post verdwijnt voor iedereen.', [
      { text: 'Nee' },
      {
        text: 'Ja',
        style: 'destructive',
        onPress: async () => {
          await supabase.storage.from('media').remove([p.media_path]);
          await supabase.from('posts').delete().eq('id', p.id);
          load();
        },
      },
    ]);
  }

  const header = (
    <View style={styles.card}>
      {picked ? (
        <>
          {picked.type === 'video' ? (
            <Text style={styles.text}>🎬 Video gekozen</Text>
          ) : (
            <Image source={{ uri: picked.uri }} style={styles.preview} />
          )}
          <TextInput
            style={styles.input}
            placeholder="Zeg er iets bij…"
            placeholderTextColor={colors.muted}
            value={caption}
            onChangeText={setCaption}
            maxLength={200}
          />
          <View style={styles.row}>
            <Pressable style={[styles.btn, { backgroundColor: colors.card }]} onPress={() => setPicked(null)}>
              <Text style={styles.btnText}>Annuleer</Text>
            </Pressable>
            <Pressable style={styles.btn} onPress={upload} disabled={uploading}>
              {uploading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Delen</Text>}
            </Pressable>
          </View>
        </>
      ) : (
        <View style={styles.row}>
          <Pressable style={styles.btn} onPress={() => pick(true)}>
            <Text style={styles.btnText}>📸 Camera</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={() => pick(false)}>
            <Text style={styles.btnText}>🖼️ Galerij</Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      data={posts}
      keyExtractor={(p) => String(p.id)}
      ListHeaderComponent={header}
      contentContainerStyle={{ padding: 16, gap: 14 }}
      refreshing={loading}
      onRefresh={load}
      ListEmptyComponent={!loading ? <Text style={styles.muted}>Nog niks gedeeld. Jij eerst!</Text> : undefined}
      renderItem={({ item: p }) => {
        const liked = p.likes.some((l) => l.user_id === userId);
        return (
          <View style={styles.card}>
            <Text style={styles.author}>
              {p.profiles?.avatar} {p.profiles?.display_name}
              <Text style={styles.muted}>  {new Date(p.created_at).toLocaleString('nl-BE')}</Text>
            </Text>
            {p.url &&
              (p.media_type === 'video' ? <Video uri={p.url} /> : <Image source={{ uri: p.url }} style={styles.media} />)}
            {p.caption && <Text style={styles.text}>{p.caption}</Text>}
            <View style={styles.row}>
              <Pressable onPress={() => toggleLike(p)}>
                <Text style={styles.text}>
                  {liked ? '🔥' : '🤍'} {p.likes.length}
                </Text>
              </Pressable>
              {p.user_id === userId && (
                <Pressable onPress={() => remove(p)}>
                  <Text style={styles.muted}>🗑️ verwijder</Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      }}
    />
  );
}

function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });
  return <VideoView player={player} style={styles.media} nativeControls contentFit="cover" />;
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 10 },
  row: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  btn: { flex: 1, backgroundColor: colors.accent, borderRadius: 12, padding: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  input: { backgroundColor: colors.bg, color: colors.text, borderRadius: 10, padding: 12 },
  preview: { width: '100%', aspectRatio: 1, borderRadius: 10 },
  media: { width: '100%', aspectRatio: 1, borderRadius: 10, backgroundColor: '#000' },
  author: { color: colors.text, fontWeight: '700', fontSize: 16 },
  text: { color: colors.text, fontSize: 16 },
  muted: { color: colors.muted, fontWeight: '400', fontSize: 13 },
});
