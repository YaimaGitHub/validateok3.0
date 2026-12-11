import type { CSSProperties } from "react"

const WORD_STAGGER_MS = 90
const SHIMMER_START_MS = 600

type GreetingTextProps = {
  text: string
}

export function GreetingText({ text }: GreetingTextProps) {
  const words = text.split(" ")

  return (
    <span className="inline-flex flex-wrap justify-center gap-x-1.5">
      {words.map((word, index) => (
        <span
          key={`${word}-${index}`}
          className="greeting-word"
          style={
            {
              "--word-delay": `${index * WORD_STAGGER_MS}ms`,
              "--shimmer-delay": `${index * WORD_STAGGER_MS + SHIMMER_START_MS}ms`,
            } as CSSProperties
          }
        >
          {word}
        </span>
      ))}
    </span>
  )
}
