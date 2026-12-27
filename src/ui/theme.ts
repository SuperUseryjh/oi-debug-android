import { Platform, StyleSheet } from 'react-native';

export const colors = {
  canvas: '#F6F8FD', surface: '#FFFFFF', ink: '#15203D', text: '#364361',
  muted: '#616F8B', hint: '#818DA6', line: '#E2E7F2', border: '#CDD5E6',
  blue: '#3959ED', tint: '#ECF0FF', lightBlue: '#B6C6FF',
  green: '#087F62', mint: '#E4F8F1', red: '#BD3548', blush: '#FFF0F2',
};

export const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
export const wideAt = 840;

export const ui = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stack: { gap: 16 },
  page: { width: '100%', maxWidth: 1024, padding: 18, paddingBottom: 32, alignSelf: 'center', gap: 18 },
  card: {
    backgroundColor: colors.surface, padding: 20, borderRadius: 22, gap: 18,
    borderWidth: 1, borderColor: colors.line, boxShadow: '0 3px 10px rgba(38, 55, 96, 0.035)',
  },
  title: { fontSize: 25, lineHeight: 34, fontWeight: '800', color: colors.ink },
  heading: { fontSize: 18, lineHeight: 26, fontWeight: '700', color: colors.ink },
  label: { fontSize: 15, lineHeight: 22, fontWeight: '600', color: colors.ink },
  body: { color: colors.text, fontSize: 15, lineHeight: 24 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  link: { color: colors.blue, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.line },
});
