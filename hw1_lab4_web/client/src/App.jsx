import SwipeDeck from './SwipeDeck.jsx'

export default function App() {
  return (
    <main className="page-shell">
      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">Một chút rung động, không lời hứa</p>
        <h1 id="page-title">Hẹn Hò Nhưng Không Yêu</h1>
        <p className="intro-copy">
          Không cần lời hứa. Chỉ cần thành thật với cảm giác đầu tiên.
        </p>
      </section>
      <SwipeDeck />
      <footer className="page-footer">Một trò chơi nhỏ về những lựa chọn không quá nghiêm túc.</footer>
    </main>
  )
}
