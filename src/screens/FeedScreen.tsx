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
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../theme';
import { Sticker, Tag, Title, Body, NeonButton } from '../ui';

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
    <View style={{ gap: 18, marginBottom: 6 }}>
      <View style={styles.headRow}>
        <Title style={{ fontSize: 44 }}>Clips</Title>
        <Tag color={colors.cyan} rotate={-6} size={20}>
          show your tricks
        </Tag>
      </View>
      {picked ? (
        <Sticker shadow={colors.cyan}>
          {picked.type === 'video' ? (
            <Body>🎬 Video klaar om te droppen</Body>
          ) : (
            <Image source={{ uri: picked.uri }} style={styles.preview} />
          )}
          <TextInput
            style={styles.input}
            placeholder="zeg er iets bij…"
            placeholderTextColor={colors.muted}
            value={caption}
            onChangeText={setCaption}
            maxLength={200}
          />
          <View style={styles.row}>
            <NeonButton label="Nah" size="sm" color={colors.card} textColor={colors.text} onPress={() => setPicked(null)} style={{ flex: 1 }} />
            <NeonButton label="Drop it 🔥" size="sm" color={colors.cyan} onPress={upload} busy={uploading} style={{ flex: 2 }} />
          </View>
        </Sticker>
      ) : (
        <View style={styles.row}>
          <NeonButton label="📸 Filmen" color={colors.pink} onPress={() => pick(true)} style={{ flex: 1 }} />
          <NeonButton label="🖼️ Galerij" color={colors.cyan} onPress={() => pick(false)} style={{ flex: 1 }} />
        </View>
      )}
    </View>
  );

  const shadows = [colors.lime, colors.pink, colors.cyan];

  return (
    <FlatList
      data={posts}
      keyExtractor={(p) => String(p.id)}
      ListHeaderComponent={header}
      contentContainerStyle={{ padding: 18, gap: 24, paddingBottom: 40 }}
      refreshing={loading}
      onRefresh={load}
      ListEmptyComponent={
        !loading ? (
          <View style={{ alignItems: 'center', marginTop: 30 }}>
            <Tag color={colors.lime} rotate={-3} size={22}>nog niks gedropt… jij eerst!</Tag>
          </View>
        ) : undefined
      }
      renderItem={({ item: p, index }) => {
        const liked = p.likes.some((l) => l.user_id === userId);
        return (
          <Sticker shadow={shadows[index % 3]} rotate={index % 2 ? 0.8 : -0.8}>
            <View style={styles.authorRow}>
              <Text style={styles.author}>
                {p.profiles?.avatar} {p.profiles?.display_name}
              </Text>
              <Text style={styles.muted}>{timeAgo(p.created_at)}</Text>
            </View>
            {p.url &&
              (p.media_type === 'video' ? <Video uri={p.url} /> : <Image source={{ uri: p.url }} style={styles.media} />)}
            {p.caption && <Body>{p.caption}</Body>}
            <View style={styles.row}>
              <Pressable onPress={() => toggleLike(p)} style={[styles.like, liked && styles.liked]}>
                <Text style={[styles.likeText, liked && { color: colors.ink }]}>
                  🔥 {p.likes.length}
                </Text>
              </Pressable>
              <View style={{ flex: 1 }} />
              {p.user_id === userId && (
                <Pressable onPress={() => remove(p)}>
                  <Text style={styles.muted}>🗑️ weg</Text>
                </Pressable>
              )}
            </View>
          </Sticker>
        );
      }}
    />
  );
}

function timeAgo(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'net';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} u`;
  return `${Math.floor(h / 24)} d`;
}

function Video({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });
  return <VideoView player={player} style={styles.media} nativeControls contentFit="cover" />;
}

const styles = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  input: {
    backgroundColor: colors.bg,
    color: colors.text,
    borderWidth: 2,
    borderColor: colors.line,
    borderRadius: 4,
    padding: 12,
    fontFamily: fonts.body,
  },
  preview: { width: '100%', aspectRatio: 1, borderRadius: 2 },
  media: { width: '100%', aspectRatio: 1, borderRadius: 2, backgroundColor: '#000' },
  authorRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  author: { fontFamily: fonts.display, color: colors.text, fontSize: 20, textTransform: 'uppercase', letterSpacing: 1 },
  muted: { fontFamily: fonts.body, color: colors.muted, fontSize: 13 },
  like: { borderWidth: 2, borderColor: colors.line, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 14 },
  liked: { backgroundColor: colors.lime, borderColor: colors.lime },
  likeText: { fontFamily: fonts.bodyBold, color: colors.text, fontSize: 15 },
});
