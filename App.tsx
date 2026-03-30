import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { renderDeckCard } from './src/components/DeckCard';
import { countDueAssessments, orderFeedForDelayedReview } from './src/data/feedOrder';
import { tracks } from './src/data/tracks';
import { defaultProgressState, loadProgress, recordAttempt, saveProgress } from './src/storage/progress';
import {
  defaultExperimentalFeatures,
  defaultTeachingConfig,
  type ExperimentalFeatures,
  type FeedCard,
  type ProgressState,
  type TeachingConfig,
} from './src/types';

type Screen = 'home' | 'learn';

function repeatFeed<T>(items: T[], times: number): T[] {
  if (times <= 1) return items;
  const out: T[] = [];
  for (let i = 0; i < times; i++) out.push(...items);
  return out;
}

function isAssessmentCard(c: FeedCard): boolean {
  return c.kind === 'quiz' || c.kind === 'order';
}

export default function App() {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const headerH = 56;
  const cardHeight = height - headerH - insets.top;

  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [methodOpen, setMethodOpen] = useState(false);
  const [labsOpen, setLabsOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  const [sessionRepeats, setSessionRepeats] = useState<number>(defaultTeachingConfig().loopMultiplier);
  const [learnSessionKey, setLearnSessionKey] = useState(0);

  const secretTapsRef = useRef<number[]>([]);

  useEffect(() => {
    let alive = true;
    loadProgress().then((p) => {
      if (alive) setProgress(p);
    });
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback((next: ProgressState) => {
    setProgress(next);
    saveProgress(next);
  }, []);

  const features = progress?.experimentalFeatures ?? defaultExperimentalFeatures();
  const teaching: TeachingConfig = progress?.teachingConfig ?? defaultTeachingConfig();
  const circularLoop = teaching.circularLoop;

  const activeTrackIds =
    teaching.enabledTrackIds?.length ? teaching.enabledTrackIds : defaultTeachingConfig().enabledTrackIds;

  const activeTracks = useMemo(() => {
    const enabled = new Set(activeTrackIds);
    const list = tracks.filter((t) => enabled.has(t.id));
    return list.length ? list : tracks;
  }, [activeTrackIds]);

  const baseFeed: FeedCard[] = useMemo(() => {
    return activeTracks.flatMap((t) => t.feed);
  }, [activeTracks]);

  const orderedBaseFeed: FeedCard[] = useMemo(() => {
    return orderFeedForDelayedReview(baseFeed, progress ?? defaultProgressState());
  }, [baseFeed, progress]);

  useEffect(() => {
    if (!progress) return;
    if (screen !== 'learn') return;
    setSessionRepeats(circularLoop ? Math.max(1, teaching.loopMultiplier) : 1);
  }, [progress, screen, circularLoop, teaching.loopMultiplier]);

  const feedData = useMemo(() => {
    const repeats = circularLoop ? Math.max(1, sessionRepeats) : 1;
    return repeatFeed(orderedBaseFeed, repeats);
  }, [orderedBaseFeed, circularLoop, sessionRepeats]);

  const assessmentCards = useMemo(() => baseFeed.filter(isAssessmentCard), [baseFeed]);
  const assessmentIdsSet = useMemo(() => new Set(assessmentCards.map((c) => c.id)), [assessmentCards]);

  const mastered = progress ? progress.masteredIds.filter((id) => assessmentIdsSet.has(id)).length : 0;
  const totalAssessments = assessmentCards.length;

  const dueCount = progress ? countDueAssessments(baseFeed, progress) : 0;
  const showStreak = features.streakPill && (progress?.streakDays ?? 0) > 0;

  const outcomeHaptics = features.outcomeHaptics;

  const setFeature = useCallback(
    (key: keyof ExperimentalFeatures, value: boolean) => {
      if (!progress) return;
      persist({
        ...progress,
        experimentalFeatures: {
          ...defaultExperimentalFeatures(),
          ...progress.experimentalFeatures,
          [key]: value,
        },
      });
    },
    [progress, persist],
  );

  const onQuizAnswer = useCallback(
    (id: string, correct: boolean) => {
      if (!progress) return;
      persist(recordAttempt(progress, id, correct, true));
    },
    [progress, persist],
  );

  const onOrderSubmit = useCallback(
    (id: string, correct: boolean) => {
      if (!progress) return;
      persist(recordAttempt(progress, id, correct, true));
    },
    [progress, persist],
  );

  const onMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const idx = Math.round(y / cardHeight);

      if (
        circularLoop &&
        baseFeed.length > 0 &&
        idx >= feedData.length - baseFeed.length * 2 &&
        sessionRepeats < 40
      ) {
        setSessionRepeats((r) => Math.min(40, r + 1));
      }

      if (!progress?.experimentalFeatures?.resumeScroll) return;

      const clamped = Math.max(0, Math.min(feedData.length - 1, idx));
      if (clamped === progress.lastScrollIndex) return;

      persist({ ...progress, lastScrollIndex: clamped });
    },
    [baseFeed.length, cardHeight, circularLoop, feedData.length, persist, progress, sessionRepeats],
  );

  const tryOpenAdminSecret = useCallback(() => {
    const now = Date.now();
    secretTapsRef.current = secretTapsRef.current.filter((t) => now - t < 2500);
    secretTapsRef.current.push(now);
    if (secretTapsRef.current.length >= 7) {
      secretTapsRef.current = [];
      setAdminOpen(true);
    }
  }, []);

  const setTeachingConfig = useCallback(
    (next: Partial<TeachingConfig>) => {
      if (!progress) return;
      const merged: TeachingConfig = {
        ...defaultTeachingConfig(),
        ...(progress.teachingConfig ?? {}),
        ...next,
      };

      persist({
        ...progress,
        teachingConfig: merged,
        // If the feed changes, jump back to a safe spot.
        lastScrollIndex: 0,
      });
      setLearnSessionKey((k) => k + 1);
    },
    [progress, persist],
  );

  if (!progress) {
    return (
      <View style={[styles.boot, { height }]}>
        <Text style={styles.bootText}>Loading…</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  const masteredLabel = `${mastered} / ${totalAssessments}`;
  const resume = features.resumeScroll;
  const initialIndex =
    resume && feedData.length > 0 ? Math.max(0, Math.min(feedData.length - 1, progress.lastScrollIndex ?? 0)) : 0;

  const activeTrackLabel =
    activeTracks.length === 1 ? activeTracks[0].name : `${activeTracks.length} tracks`;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {screen === 'home' ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.homeContent}>
          <Pressable onPress={tryOpenAdminSecret}>
            <Text style={styles.brand}>Learn Scroll</Text>
          </Pressable>
          <Text style={styles.homeTitle}>Start small</Text>
          <Text style={styles.homeSub}>
            Pick what you want to learn. Then swipe and tap—no “big study session” needed.
          </Text>

          <View style={styles.trackList}>
            {tracks.map((t) => {
              const enabled = activeTrackIds.includes(t.id);
              const trackAssessmentCards = t.feed.filter(isAssessmentCard);
              const assessmentSet = new Set(trackAssessmentCards.map((c) => c.id));
              const trackMastered = progress.masteredIds.filter((id) => assessmentSet.has(id)).length;
              const trackTotal = trackAssessmentCards.length;
              const trackDue = countDueAssessments(t.feed, progress);

              return (
                <View key={t.id} style={styles.trackCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.trackName}>{t.name}</Text>
                    <Text style={styles.trackDesc}>{t.description}</Text>
                    <Text style={styles.trackMeta}>
                      First-try wins: {trackMastered} / {trackTotal}
                    </Text>
                    {features.delayedReview && trackDue > 0 && (
                      <Text style={styles.trackDue}>Due now: {trackDue}</Text>
                    )}
                  </View>

                  <Pressable
                    style={[styles.primaryBtn, !enabled ? styles.primaryBtnDisabled : undefined]}
                    disabled={!enabled}
                    onPress={() => {
                      setTeachingConfig({ enabledTrackIds: [t.id] });
                      setScreen('learn');
                    }}
                  >
                    <Text style={styles.primaryBtnText}>Learn</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <View style={styles.homeFooter}>
            <Text style={styles.homeFooterText}>
              Tip: this is designed for quick, repeatable practice. Scroll until something clicks—then keep going.
            </Text>
          </View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <SafeAreaView edges={['top']} style={[styles.safeTop, { backgroundColor: '#0c0e12' }]}>
            <View style={[styles.header, { width }]}>
              <View style={styles.headerLeft}>
                <View style={styles.headerLeftTop}>
                  <Pressable
                    onPress={() => setScreen('home')}
                    style={styles.trackChangeBtn}
                    accessibilityLabel="Change track"
                  >
                    <Text style={styles.trackChangeBtnText}>Tracks</Text>
                  </Pressable>
                  <Pressable onPress={tryOpenAdminSecret}>
                    <Text style={styles.brand}>Learn Scroll</Text>
                  </Pressable>
                </View>
                <Text style={styles.sub}>
                  {activeTrackLabel} · doomscroll with receipts
                </Text>
              </View>

              <View style={styles.headerRight}>
                <View style={styles.pillCol}>
                  <Text style={styles.pill}>First-try wins: {masteredLabel}</Text>
                  {showStreak && (
                    <Text style={styles.pillStreak}>Streak: {progress.streakDays} days</Text>
                  )}
                  {features.delayedReview && dueCount > 0 && (
                    <Text style={styles.pillDue}>Due now: {dueCount}</Text>
                  )}
                </View>
                <Pressable onPress={() => setLabsOpen(true)} style={styles.iconBtn} accessibilityLabel="Teaching tweaks">
                  <Text style={styles.iconBtnText}>⚗</Text>
                </Pressable>
                <Pressable onPress={() => setMethodOpen(true)} style={styles.iconBtn} accessibilityLabel="What this measures">
                  <Text style={styles.iconBtnText}>?</Text>
                </Pressable>
              </View>
            </View>
          </SafeAreaView>

          <FlatList
            key={learnSessionKey}
            data={feedData}
            keyExtractor={(item, index) => `${item.id}-${index}`}
            pagingEnabled
            decelerationRate="fast"
            showsVerticalScrollIndicator={false}
            snapToInterval={cardHeight}
            snapToAlignment="start"
            initialScrollIndex={resume && feedData.length > 0 ? initialIndex : undefined}
            initialNumToRender={Math.min(12, Math.max(1, feedData.length))}
            onMomentumScrollEnd={onMomentumScrollEnd}
            getItemLayout={(_, index) => ({
              length: cardHeight,
              offset: cardHeight * index,
              index,
            })}
            renderItem={(info) =>
              renderDeckCard({
                info,
                cardHeight,
                progress,
                outcomeHaptics,
                onQuizAnswer,
                onOrderSubmit,
              })
            }
          />
        </View>
      )}

      <Modal visible={methodOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>What this app tracks</Text>
            <Text style={styles.modalBody}>
              This is a “remember it fast” app. It helps with facts, ordering steps, and quick quizzes.
            </Text>
            <Text style={styles.modalBody}>
              Your “first-try wins” means you got it right without peeking. For a real-life test: do it once from memory,
              then check if you missed anything.
            </Text>
            <Text style={styles.modalBody}>
              Skills that fit: vocabulary, theory, checklists, and any sequence you can practice by recall. Skills that don’t fit
              well: open-ended creativity and fine-motor practice.
            </Text>
            <Pressable style={styles.modalClose} onPress={() => setMethodOpen(false)}>
              <Text style={styles.modalCloseText}>Back</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={labsOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Teaching tweaks</Text>
            <Text style={styles.modalBody}>Small changes you can try. Everything is stored on-device.</Text>

            <View style={styles.labRow}>
              <View style={styles.labText}>
                <Text style={styles.labTitle}>Streak</Text>
                <Text style={styles.labSub}>Show a days-in-a-row pill in the header.</Text>
              </View>
              <Switch value={features.streakPill} onValueChange={(v) => setFeature('streakPill', v)} />
            </View>

            <View style={styles.labRow}>
              <View style={styles.labText}>
                <Text style={styles.labTitle}>Resume</Text>
                <Text style={styles.labSub}>When you reopen, jump to the last card you saw.</Text>
              </View>
              <Switch value={features.resumeScroll} onValueChange={(v) => setFeature('resumeScroll', v)} />
            </View>

            <View style={styles.labRow}>
              <View style={styles.labText}>
                <Text style={styles.labTitle}>Haptics</Text>
                <Text style={styles.labSub}>Vibrate a little on correct / incorrect.</Text>
              </View>
              <Switch value={features.outcomeHaptics} onValueChange={(v) => setFeature('outcomeHaptics', v)} />
            </View>

            <View style={styles.labRow}>
              <View style={styles.labText}>
                <Text style={styles.labTitle}>Delayed review</Text>
                <Text style={styles.labSub}>Show “due” quizzes/orders earlier.</Text>
              </View>
              <Switch value={features.delayedReview} onValueChange={(v) => setFeature('delayedReview', v)} />
            </View>

            <Pressable style={styles.modalClose} onPress={() => setLabsOpen(false)}>
              <Text style={styles.modalCloseText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={adminOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Teacher panel (hidden)</Text>
            <Text style={styles.modalBody}>Choose what to teach, and how “looping + review” should behave.</Text>

            <Text style={styles.sectionTitle}>What to teach</Text>
            <View style={{ gap: 6 }}>
              {tracks.map((t) => {
                const enabled = activeTrackIds.includes(t.id);
                return (
                  <View key={t.id} style={styles.labRow}>
                    <View style={styles.labText}>
                      <Text style={styles.labTitle}>{t.name}</Text>
                      <Text style={styles.labSub}>{t.description}</Text>
                    </View>
                    <Switch
                      value={enabled}
                      onValueChange={(v) => {
                        const next = new Set(activeTrackIds);
                        if (v) next.add(t.id);
                        else next.delete(t.id);
                        const list = Array.from(next);
                        // Always keep at least one track.
                        if (!list.length) return;
                        setTeachingConfig({ enabledTrackIds: list });
                      }}
                    />
                  </View>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>How to teach</Text>
            <View style={styles.labRow}>
              <View style={styles.labText}>
                <Text style={styles.labTitle}>Circular loop</Text>
                <Text style={styles.labSub}>Never “stop” — repeat the feed.</Text>
              </View>
              <Switch value={teaching.circularLoop} onValueChange={(v) => setTeachingConfig({ circularLoop: v })} />
            </View>

            <View style={styles.loopRow}>
              <View style={styles.labText}>
                <Text style={styles.labTitle}>Loop length</Text>
                <Text style={styles.labSub}>How many pages to preload before we auto-extend.</Text>
              </View>
              <View style={styles.loopStepper}>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => setTeachingConfig({ loopMultiplier: Math.max(1, teaching.loopMultiplier - 1) })}
                >
                  <Text style={styles.stepBtnText}>-</Text>
                </Pressable>
                <Text style={styles.loopValue}>{teaching.loopMultiplier}x</Text>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => setTeachingConfig({ loopMultiplier: Math.min(10, teaching.loopMultiplier + 1) })}
                >
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Extra tweaks</Text>
            <View style={styles.labRow}>
              <View style={styles.labText}>
                <Text style={styles.labTitle}>Delayed review</Text>
                <Text style={styles.labSub}>Bring due cards closer to the front.</Text>
              </View>
              <Switch value={features.delayedReview} onValueChange={(v) => setFeature('delayedReview', v)} />
            </View>

            <View style={styles.labRow}>
              <View style={styles.labText}>
                <Text style={styles.labTitle}>Haptics</Text>
                <Text style={styles.labSub}>Tiny feedback on answers.</Text>
              </View>
              <Switch value={features.outcomeHaptics} onValueChange={(v) => setFeature('outcomeHaptics', v)} />
            </View>

            <Pressable
              style={styles.dangerBtn}
              onPress={() => {
                const fresh = defaultProgressState();
                setProgress(fresh);
                saveProgress(fresh);
                setAdminOpen(false);
                setLearnSessionKey((k) => k + 1);
                setScreen('home');
              }}
            >
              <Text style={styles.dangerBtnText}>Reset progress</Text>
            </Pressable>

            <Pressable style={styles.modalClose} onPress={() => setAdminOpen(false)}>
              <Text style={styles.modalCloseText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0c0e12',
  },
  boot: {
    flex: 1,
    backgroundColor: '#0c0e12',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bootText: { color: '#9ca3af', fontSize: 16 },

  safeTop: {
    width: '100%',
  },

  brand: {
    color: '#f9fafb',
    fontSize: 18,
    fontWeight: '700',
  },

  header: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#222632',
    backgroundColor: '#0c0e12',
  },
  headerLeft: { flexShrink: 1 },
  headerLeftTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sub: {
    color: '#6b7280',
    fontSize: 11,
    marginTop: 2,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  pillCol: { alignItems: 'flex-end', gap: 2, maxWidth: 170 },
  pill: {
    color: '#a5b4fc',
    fontSize: 12,
    fontWeight: '600',
  },
  pillStreak: {
    color: '#fbbf24',
    fontSize: 11,
    fontWeight: '600',
  },
  pillDue: {
    color: '#fb923c',
    fontSize: 11,
    fontWeight: '600',
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1f2430',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#2f3544',
  },
  iconBtnText: {
    color: '#c7d2fe',
    fontWeight: '700',
    fontSize: 14,
  },

  trackChangeBtn: {
    backgroundColor: '#1f2430',
    borderWidth: 1,
    borderColor: '#2f3544',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackChangeBtnText: {
    color: '#c7d2fe',
    fontWeight: '800',
    fontSize: 12,
  },

  homeContent: { padding: 16, gap: 14, paddingTop: 26 },
  homeTitle: { color: '#f3f4f6', fontSize: 26, fontWeight: '800' },
  homeSub: { color: '#9ca3af', fontSize: 15, lineHeight: 22, marginTop: -6 },

  trackList: { gap: 12, marginTop: 10 },
  trackCard: {
    backgroundColor: '#121418',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#222632',
    flexDirection: 'row',
    gap: 12,
  },
  trackName: { color: '#f3f4f6', fontSize: 18, fontWeight: '700' },
  trackDesc: { color: '#8b93a1', fontSize: 13, marginTop: 6, lineHeight: 18 },
  trackMeta: { color: '#6b7280', fontSize: 13, marginTop: 10 },
  trackDue: { color: '#fb923c', fontSize: 13, marginTop: 6, fontWeight: '600' },

  primaryBtn: {
    backgroundColor: '#4f6bff',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 92,
  },
  primaryBtnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: '#fff', fontWeight: '800' },

  homeFooter: { marginTop: 14, paddingBottom: 26 },
  homeFooterText: { color: '#6b7280', fontSize: 12, lineHeight: 18 },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#151821',
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 32,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    gap: 12,
    maxHeight: '88%',
  },
  modalTitle: {
    color: '#f3f4f6',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  modalBody: {
    color: '#b8c0d0',
    fontSize: 15,
    lineHeight: 23,
  },

  labRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2a2f3a',
  },
  labText: { flex: 1 },
  labTitle: {
    color: '#e5e7eb',
    fontSize: 15,
    fontWeight: '600',
  },
  labSub: {
    color: '#8b93a1',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },

  sectionTitle: { color: '#e5e7eb', fontWeight: '700', fontSize: 14, marginTop: 6 },

  loopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#2a2f3a',
  },
  loopStepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  loopValue: { color: '#f3f4f6', fontWeight: '800', minWidth: 66, textAlign: 'center' },
  stepBtn: {
    backgroundColor: '#1f2430',
    borderWidth: 1,
    borderColor: '#2f3544',
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { color: '#c7d2fe', fontWeight: '800' },

  modalClose: {
    marginTop: 8,
    backgroundColor: '#4f6bff',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalCloseText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },

  dangerBtn: {
    marginTop: 10,
    backgroundColor: '#7f1d1d',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#991b1b',
  },
  dangerBtnText: { color: '#fff', fontWeight: '800' },
});

