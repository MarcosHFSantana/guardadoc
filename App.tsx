import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, BackHandler, FlatList, Image, KeyboardAvoidingView,
  Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text,
  TextInput, View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { Session } from '@supabase/supabase-js';
import { supabase, Relatorio } from './src/supabase';

const MSG_REDE = 'Sem conexão ou servidor indisponível. Verifique a internet e tente novamente.';
const hoje = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function b64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = B64.indexOf(clean[i]);
    const b = B64.indexOf(clean[i + 1]);
    const c = i + 2 < clean.length ? B64.indexOf(clean[i + 2]) : -1;
    const d = i + 3 < clean.length ? B64.indexOf(clean[i + 3]) : -1;
    out[o++] = (a << 2) | (b >> 4);
    if (c >= 0) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0) out[o++] = ((c & 3) << 6) | d;
  }
  return out.slice(0, o);
}

function Btn({ label, onPress, kind = 'primary', disabled }: {
  label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={disabled}
      style={[s.btn, kind === 'ghost' && s.btnGhost, kind === 'danger' && s.btnDanger, disabled && { opacity: 0.5 }]}>
      <Text style={[s.btnTxt, kind === 'ghost' && { color: '#1f3a5f' }]}>{label}</Text>
    </Pressable>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);

  async function entrar() {
    setErro(''); setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
      if (error) setErro(error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : MSG_REDE);
    } catch { setErro(MSG_REDE); }
    setBusy(false);
  }

  return (
    <View style={s.center}>
      <Text style={s.titulo}>GuardaDoc</Text>
      <Text style={s.sub}>Relatórios da Guarda Universitária</Text>
      <TextInput style={s.input} placeholder="E-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <TextInput style={s.input} placeholder="Senha" secureTextEntry value={senha} onChangeText={setSenha} />
      {!!erro && <Text style={s.erro}>{erro}</Text>}
      <Btn label={busy ? 'Entrando...' : 'Entrar'} onPress={entrar} disabled={busy || !email || !senha} />
    </View>
  );
}

function Lista({ onNovo, onAbrir, onSair }: { onNovo: () => void; onAbrir: (r: Relatorio) => void; onSair: () => void }) {
  const [itens, setItens] = useState<Relatorio[]>([]);
  const [status, setStatus] = useState<'todos' | 'registrado' | 'revisado'>('todos');
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);

  const carregar = useCallback(async () => {
    setBusy(true); setErro('');
    try {
      let q = supabase.from('relatorios').select('*').order('criado_em', { ascending: false });
      if (status !== 'todos') q = q.eq('status', status);
      if (/^\d{4}-\d{2}-\d{2}$/.test(data)) q = q.eq('data_ocorrencia', data);
      const { data: rows, error } = await q;
      if (error) throw error;
      setItens((rows ?? []) as Relatorio[]);
    } catch { setErro(MSG_REDE); }
    setBusy(false);
  }, [status, data]);

  useEffect(() => { carregar(); }, [carregar]);

  return (
    <View style={{ flex: 1 }}>
      <View style={s.topo}>
        <Text style={s.topoTitulo}>Relatórios</Text>
        <Pressable onPress={onSair}><Text style={s.link}>Sair</Text></Pressable>
      </View>
      <View style={s.filtros}>
        {(['todos', 'registrado', 'revisado'] as const).map((f) => (
          <Pressable key={f} onPress={() => setStatus(f)} style={[s.chip, status === f && s.chipOn]}>
            <Text style={[s.chipTxt, status === f && { color: '#fff' }]}>{f}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput style={[s.input, { marginHorizontal: 16 }]} placeholder="Filtrar por data (AAAA-MM-DD)" value={data} onChangeText={setData} />
      {!!erro && (
        <View style={{ paddingHorizontal: 16 }}>
          <Text style={s.erro}>{erro}</Text>
          <Btn label="Tentar novamente" onPress={carregar} kind="ghost" />
        </View>
      )}
      {busy && <ActivityIndicator style={{ margin: 12 }} />}
      <FlatList
        data={itens}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={!busy && !erro ? <Text style={s.vazio}>Nenhum relatório encontrado.</Text> : null}
        renderItem={({ item }) => (
          <Pressable style={s.card} onPress={() => onAbrir(item)}>
            <Text style={s.cardTitulo}>{item.titulo}</Text>
            <Text style={s.cardMeta}>{item.data_ocorrencia ?? 'sem data'} · {item.local ?? 'sem local'} · {item.status}</Text>
          </Pressable>
        )}
      />
      <View style={{ padding: 16 }}><Btn label="Novo relatório" onPress={onNovo} /></View>
    </View>
  );
}

function Novo({ onVoltar, onFeito }: { onVoltar: () => void; onFeito: () => void }) {
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [local, setLocal] = useState('');
  const [data, setData] = useState(hoje());
  const [foto, setFoto] = useState<string | null>(null);
  const [fotoB64, setFotoB64] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);

  async function tirarFoto() {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) { setErro('Permissão da câmera negada. Libere nas configurações do aparelho.'); return; }
    const r = await ImagePicker.launchCameraAsync({ quality: 0.5, base64: true });
    if (!r.canceled) { setFoto(r.assets[0].uri); setFotoB64(r.assets[0].base64 ?? null); setEnviado(null); setErro(''); }
  }
  async function daGaleria() {
    const r = await ImagePicker.launchImageLibraryAsync({ quality: 0.5, base64: true });
    if (!r.canceled) { setFoto(r.assets[0].uri); setFotoB64(r.assets[0].base64 ?? null); setEnviado(null); setErro(''); }
  }

  async function enviar() {
    setErro('');
    if (!titulo.trim()) { setErro('Informe o título.'); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) { setErro('Data no formato AAAA-MM-DD.'); return; }
    if (!foto) { setErro('Tire ou escolha a foto do documento.'); return; }
    setBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) throw new Error('sem sessão');
      let path = enviado;
      if (!path) {
        if (!fotoB64) throw new Error('foto sem dados');
        const buf = b64ToBytes(fotoB64);
        if (buf.length < 1000) throw new Error('foto invalida');
        path = `${uid}/${Date.now()}.jpg`;
        const up = await supabase.storage.from('relatorios').upload(path, buf, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        setEnviado(path);
      }
      const ins = await supabase.from('relatorios').insert({
        titulo: titulo.trim(), descricao: descricao.trim() || null, local: local.trim() || null,
        data_ocorrencia: data, imagem_path: path,
      });
      if (ins.error) throw ins.error;
      onFeito();
    } catch {
      setErro('Falha no envio. Seus dados foram mantidos. ' + MSG_REDE);
    }
    setBusy(false);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <Text style={s.topoTitulo}>Novo relatório</Text>
        <Text style={s.aviso}>Use apenas dados fictícios nos testes.</Text>
        <TextInput style={s.input} placeholder="Título" value={titulo} onChangeText={setTitulo} />
        <TextInput style={[s.input, { height: 90 }]} placeholder="Descrição" multiline value={descricao} onChangeText={setDescricao} />
        <TextInput style={s.input} placeholder="Local" value={local} onChangeText={setLocal} />
        <TextInput style={s.input} placeholder="Data (AAAA-MM-DD)" value={data} onChangeText={setData} />
        {foto && <Image source={{ uri: foto }} style={s.foto} />}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Btn label="Tirar foto" onPress={tirarFoto} kind="ghost" /></View>
          <View style={{ flex: 1 }}><Btn label="Galeria" onPress={daGaleria} kind="ghost" /></View>
        </View>
        {!!erro && <Text style={s.erro}>{erro}</Text>}
        <View style={{ height: 8 }} />
        <Btn label={busy ? 'Enviando...' : 'Enviar'} onPress={enviar} disabled={busy} />
        <View style={{ height: 8 }} />
        <Btn label="Voltar" onPress={onVoltar} kind="ghost" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Detalhe({ r, onVoltar, onMudou }: { r: Relatorio; onVoltar: () => void; onMudou: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [status, setStatus] = useState(r.status);

  useEffect(() => {
    (async () => {
      if (!r.imagem_path) return;
      try {
        const { data, error } = await supabase.storage.from('relatorios').createSignedUrl(r.imagem_path, 120);
        if (error || !data) throw error;
        setUrl(data.signedUrl);
      } catch { setErro('Imagem indisponível ou acesso negado.'); }
    })();
  }, [r.imagem_path]);

  async function revisar() {
    try {
      const { error } = await supabase.from('relatorios').update({ status: 'revisado' }).eq('id', r.id);
      if (error) throw error;
      setStatus('revisado'); onMudou();
    } catch { setErro('Não foi possível atualizar. ' + MSG_REDE); }
  }

  function excluir() {
    Alert.alert('Excluir relatório', 'Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: async () => {
        try {
          if (r.imagem_path) await supabase.storage.from('relatorios').remove([r.imagem_path]);
          const { error } = await supabase.from('relatorios').delete().eq('id', r.id);
          if (error) throw error;
          onMudou(); onVoltar();
        } catch { setErro('Não foi possível excluir. ' + MSG_REDE); }
      } },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Text style={s.topoTitulo}>{r.titulo}</Text>
      <Text style={s.cardMeta}>{r.data_ocorrencia ?? 'sem data'} · {r.local ?? 'sem local'} · {status}</Text>
      {!!r.descricao && <Text style={{ marginVertical: 12 }}>{r.descricao}</Text>}
      {url ? <Image source={{ uri: url }} style={s.foto} onError={() => setErro('Imagem indisponível ou arquivo inválido.')} /> : !erro && r.imagem_path ? <ActivityIndicator /> : null}
      {!!erro && <Text style={s.erro}>{erro}</Text>}
      {status !== 'revisado' && <Btn label="Marcar como revisado" onPress={revisar} />}
      <View style={{ height: 8 }} />
      <Btn label="Excluir" onPress={excluir} kind="danger" />
      <View style={{ height: 8 }} />
      <Btn label="Voltar" onPress={onVoltar} kind="ghost" />
    </ScrollView>
  );
}

type Tela = { nome: 'lista' } | { nome: 'novo' } | { nome: 'detalhe'; r: Relatorio };

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [pronto, setPronto] = useState(false);
  const [tela, setTela] = useState<Tela>({ nome: 'lista' });
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setPronto(true); })
      .catch(() => setPronto(true));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sess) => setSession(sess));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tela.nome !== 'lista') { setTela({ nome: 'lista' }); return true; }
      return false;
    });
    return () => h.remove();
  }, [tela]);

  if (!pronto) return <View style={s.center}><ActivityIndicator /></View>;

  return (
    <SafeAreaView style={s.raiz}>
      <StatusBar barStyle="dark-content" />
      {!session ? <Login /> :
        tela.nome === 'novo' ? <Novo onVoltar={() => setTela({ nome: 'lista' })} onFeito={() => { setVersao(v => v + 1); setTela({ nome: 'lista' }); }} /> :
        tela.nome === 'detalhe' ? <Detalhe r={tela.r} onVoltar={() => setTela({ nome: 'lista' })} onMudou={() => setVersao(v => v + 1)} /> :
        <Lista key={versao} onNovo={() => setTela({ nome: 'novo' })} onAbrir={(r) => setTela({ nome: 'detalhe', r })} onSair={() => supabase.auth.signOut()} />}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: '#f6f7f9', paddingTop: Platform.OS === 'android' ? 28 : 0 },
  center: { flex: 1, justifyContent: 'center', padding: 24, gap: 10 },
  titulo: { fontSize: 32, fontWeight: '700', color: '#1f3a5f' },
  sub: { color: '#55606e', marginBottom: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#d5dae1', borderRadius: 8, padding: 12, marginBottom: 10 },
  btn: { backgroundColor: '#1f3a5f', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnGhost: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#1f3a5f' },
  btnDanger: { backgroundColor: '#a62b2b' },
  btnTxt: { color: '#fff', fontWeight: '600' },
  erro: { color: '#a62b2b', marginVertical: 8 },
  aviso: { color: '#55606e', marginBottom: 10 },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  topoTitulo: { fontSize: 22, fontWeight: '700', color: '#1f3a5f' },
  link: { color: '#1f3a5f', fontWeight: '600' },
  filtros: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginBottom: 10 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: '#1f3a5f', backgroundColor: '#fff' },
  chipOn: { backgroundColor: '#1f3a5f' },
  chipTxt: { color: '#1f3a5f' },
  card: { backgroundColor: '#fff', padding: 14, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#e1e5ea' },
  cardTitulo: { fontWeight: '700', fontSize: 16 },
  cardMeta: { color: '#55606e', marginTop: 4 },
  vazio: { textAlign: 'center', color: '#55606e', marginTop: 24 },
  foto: { width: '100%', height: 260, borderRadius: 8, marginVertical: 12, backgroundColor: '#e1e5ea' },
});
