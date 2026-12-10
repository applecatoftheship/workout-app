// 自動休憩タイマーの終了の合図（音と振動）。記録画面でセットを完了にした操作の中で
// primeRestAudio() を呼んでおくと、休憩が終わったときに音を鳴らせる
// （ブラウザは、ユーザーの操作をきっかけにした場合だけ音を許すため）。
// 音の作り方は RestTimerModal.tsx の playBeep と同じ（短いビープ音を3回）。

let audioContext: AudioContext | null = null

export function primeRestAudio(): void {
  if (typeof window === 'undefined') {
    return
  }
  const AudioCtxClass =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtxClass) {
    return
  }
  try {
    if (!audioContext) {
      audioContext = new AudioCtxClass()
    } else if (audioContext.state === 'suspended') {
      void audioContext.resume()
    }
  } catch (error) {
    console.error('AudioContextの初期化に失敗しました', error)
  }
}

export function signalRestFinished(): void {
  if (audioContext) {
    try {
      const ctx = audioContext
      ;[0, 0.3, 0.6].forEach((offset) => {
        const oscillator = ctx.createOscillator()
        const gain = ctx.createGain()
        oscillator.type = 'sine'
        oscillator.frequency.value = 880
        const startTime = ctx.currentTime + offset
        gain.gain.setValueAtTime(0.0001, startTime)
        gain.gain.exponentialRampToValueAtTime(0.3, startTime + 0.01)
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.2)
        oscillator.connect(gain)
        gain.connect(ctx.destination)
        oscillator.start(startTime)
        oscillator.stop(startTime + 0.25)
      })
    } catch (error) {
      console.error('休憩終了の音を鳴らせませんでした', error)
    }
  }
  // iOS Safari など、振動に対応していない環境では何もしない
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([200, 100, 200])
    } catch (error) {
      console.error('バイブレーションの実行に失敗しました', error)
    }
  }
}
