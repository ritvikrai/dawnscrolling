import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import type { FeedCard, ProgressState } from '../types';

type Props = {
  info: ListRenderItemInfo<FeedCard>;
  cardHeight: number;
  progress: ProgressState;
  outcomeHaptics: boolean;
  onQuizAnswer: (id: string, correct: boolean) => void;
  onOrderSubmit: (id: string, correct: boolean) => void;
};

function shuffleSteps(seed: string, steps: string[]): string[] {
  const arr = [...steps];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    h = (h * 1664525 + 1013904223) >>> 0;
    const j = h % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function renderDeckCard(props: Props) {
  const { item } = props.info;
  switch (item.kind) {
    case 'info':
      return <InfoDeck item={item} cardHeight={props.cardHeight} />;
    case 'quiz':
      return (
        <QuizDeck
          item={item}
          cardHeight={props.cardHeight}
          prior={props.progress.byItemId[item.id]}
          outcomeHaptics={props.outcomeHaptics}
          onAnswer={props.onQuizAnswer}
        />
      );
    case 'order':
      return (
        <OrderDeck
          item={item}
          cardHeight={props.cardHeight}
          prior={props.progress.byItemId[item.id]}
          outcomeHaptics={props.outcomeHaptics}
          onSubmit={props.onOrderSubmit}
        />
      );
  }
}

function InfoDeck({ item, cardHeight }: { item: Extract<FeedCard, { kind: 'info' }>; cardHeight: number }) {
  return (
    <View style={[styles.card, { minHeight: cardHeight }]}>
      <Text style={styles.kicker}>Quick read</Text>
      <Text style={styles.headline}>{item.headline}</Text>
      <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.body}>{item.body}</Text>
      </ScrollView>
    </View>
  );
}

function QuizDeck({
  item,
  cardHeight,
  prior,
  outcomeHaptics,
  onAnswer,
}: {
  item: Extract<FeedCard, { kind: 'quiz' }>;
  cardHeight: number;
  prior?: { correct: boolean; attempts: number; lastAt: number };
  outcomeHaptics: boolean;
  onAnswer: (id: string, correct: boolean) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);

  const showResult = picked !== null && locked;

  return (
    <View style={[styles.card, { minHeight: cardHeight }]}>
      <Text style={styles.kicker}>Tiny quiz</Text>
      <Text style={styles.question}>{item.question}</Text>
      {item.options.map((opt, i) => {
        const isSel = picked === i;
        const isCorrect = i === item.correctIndex;
        const extra =
          showResult
            ? isCorrect
              ? styles.optionCorrect
              : isSel && !isCorrect
                ? styles.optionWrong
                : null
            : isSel
              ? styles.optionSelected
              : null;
        return (
          <Pressable
            key={i}
            style={[styles.option, extra]}
            disabled={locked}
            onPress={() => {
              if (locked) return;
              setPicked(i);
            }}
          >
            <Text style={styles.optionText}>{opt}</Text>
          </Pressable>
        );
      })}
      {!locked && picked !== null && (
        <Pressable
          style={styles.primaryBtn}
          onPress={() => {
            setLocked(true);
            const ok = picked === item.correctIndex;
            if (outcomeHaptics) {
              void Haptics.notificationAsync(
                ok
                  ? Haptics.NotificationFeedbackType.Success
                  : Haptics.NotificationFeedbackType.Error,
              );
            }
            onAnswer(item.id, ok);
          }}
        >
          <Text style={styles.primaryBtnText}>Lock it in</Text>
        </Pressable>
      )}
      {showResult && (
        <View style={styles.rationaleBox}>
          <Text style={styles.rationale}>{item.rationale}</Text>
          {picked !== item.correctIndex && (
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => {
                setPicked(null);
                setLocked(false);
              }}
            >
              <Text style={styles.secondaryBtnText}>Try again</Text>
            </Pressable>
          )}
          {prior && prior.attempts > 0 && (
            <Text style={styles.meta}>Tries so far: {prior.attempts}</Text>
          )}
        </View>
      )}
    </View>
  );
}

function OrderDeck({
  item,
  cardHeight,
  prior,
  outcomeHaptics,
  onSubmit,
}: {
  item: Extract<FeedCard, { kind: 'order' }>;
  cardHeight: number;
  prior?: { correct: boolean; attempts: number; lastAt: number };
  outcomeHaptics: boolean;
  onSubmit: (id: string, correct: boolean) => void;
}) {
  const pool = useMemo(() => shuffleSteps(item.id, item.steps), [item.id, item.steps]);
  const [sequence, setSequence] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState<boolean | null>(null);

  const remaining = pool.filter((s) => !sequence.includes(s));
  // The step pool should use the available space.
  // Previously it had a small hard `maxHeight`, so the last chip could get clipped.
  const poolMaxHeight = Math.max(220, Math.min(360, Math.round(cardHeight * 0.42)));

  return (
    <View style={[styles.card, { minHeight: cardHeight }]}>
      <Text style={styles.kicker}>Put it in order</Text>
      <Text style={styles.question}>{item.title}</Text>
      <Text style={styles.hint}>Tap the steps in the same order you’d do them.</Text>

      <View style={styles.sequence}>
        {sequence.map((s, idx) => (
          <Pressable
            key={`${idx}-${s.slice(0, 12)}`}
            onPress={() => {
              if (submitted !== null) return;
              setSequence((q) => q.filter((_, j) => j !== idx));
            }}
          >
            <Text style={styles.seqItem}>
              {idx + 1}. {s}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={[styles.poolScroll, { maxHeight: poolMaxHeight }]} contentContainerStyle={styles.poolContent}>
        {remaining.map((s) => (
          <Pressable
            key={s}
            style={styles.poolChip}
            disabled={submitted !== null}
            onPress={() => {
              if (submitted !== null) return;
              setSequence((q) => [...q, s]);
            }}
          >
            <Text style={styles.poolChipText}>{s}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {submitted === null && sequence.length === item.steps.length && (
        <Pressable
          style={styles.primaryBtn}
          onPress={() => {
            const ok =
              sequence.length === item.steps.length && sequence.every((s, i) => s === item.steps[i]);
            setSubmitted(ok);
            if (outcomeHaptics) {
              void Haptics.notificationAsync(
                ok
                  ? Haptics.NotificationFeedbackType.Success
                  : Haptics.NotificationFeedbackType.Error,
              );
            }
            onSubmit(item.id, ok);
          }}
        >
          <Text style={styles.primaryBtnText}>Check steps</Text>
        </Pressable>
      )}
      {submitted !== null && (
        <>
          <Text style={[styles.feedback, submitted ? styles.feedbackOk : styles.feedbackBad]}>
            {submitted ? 'Nice. You remembered the order.' : "Close. Re-read (or scroll back) and try again."}
          </Text>
          {!submitted && (
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => {
                setSequence([]);
                setSubmitted(null);
              }}
            >
              <Text style={styles.secondaryBtnText}>Try again</Text>
            </Pressable>
          )}
        </>
      )}
      {prior && prior.attempts > 0 && (
        <Text style={styles.meta}>Tries so far: {prior.attempts}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#121418',
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 36,
    justifyContent: 'flex-start',
  },
  kicker: {
    color: '#8b93a1',
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  headline: {
    color: '#f3f4f6',
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 14,
    lineHeight: 32,
  },
  question: {
    color: '#f3f4f6',
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 14,
    lineHeight: 28,
  },
  bodyScroll: { flexGrow: 0, maxHeight: 320 },
  body: {
    color: '#c6cad3',
    fontSize: 17,
    lineHeight: 26,
  },
  hint: {
    color: '#8b93a1',
    fontSize: 14,
    marginBottom: 10,
  },
  option: {
    borderWidth: 1,
    borderColor: '#2a2f3a',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
    backgroundColor: '#1a1e26',
  },
  optionSelected: {
    borderColor: '#6c8cff',
    backgroundColor: '#222838',
  },
  optionCorrect: {
    borderColor: '#34d399',
    backgroundColor: '#15231c',
  },
  optionWrong: {
    borderColor: '#f87171',
    backgroundColor: '#271518',
  },
  optionText: {
    color: '#e5e7eb',
    fontSize: 16,
    lineHeight: 22,
  },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: '#4f6bff',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  secondaryBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3d4556',
  },
  secondaryBtnText: {
    color: '#c7d2fe',
    fontWeight: '600',
    fontSize: 15,
  },
  rationaleBox: { marginTop: 14 },
  rationale: {
    color: '#a7afc0',
    fontSize: 15,
    lineHeight: 22,
  },
  meta: {
    marginTop: 8,
    color: '#6b7280',
    fontSize: 13,
  },
  sequence: {
    minHeight: 120,
    marginBottom: 10,
  },
  seqItem: {
    color: '#e5e7eb',
    fontSize: 15,
    marginBottom: 8,
    lineHeight: 22,
  },
  poolScroll: {},
  poolContent: { gap: 8, paddingBottom: 8 },
  poolChip: {
    backgroundColor: '#1f2430',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#2f3544',
  },
  poolChipText: {
    color: '#d1d5db',
    fontSize: 14,
    lineHeight: 20,
  },
  feedback: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: '600',
  },
  feedbackOk: { color: '#34d399' },
  feedbackBad: { color: '#fca5a5' },
});
