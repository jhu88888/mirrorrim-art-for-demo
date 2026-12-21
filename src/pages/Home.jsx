import React from "react";
import { Link } from "react-router-dom";
import { useDemo } from "../App";
export default function Home() {
  const { gallery } = useDemo();
  return (
    <main className="home">
      <section className="hero">
        <div>
          <p className="eyebrow">A SPACE FOR YOUR IMAGINATION</p>
          <h1>
            A blank page
            <br />
            invites <em>curiosity.</em>
          </h1>
          <p className="hero-description">
            让灵感有一个落脚的地方。
            <br />
            从一段文字、一张图片，开始你的视觉探索。
          </p>
          <Link className="button primary" to="/ArtRoom">
            开始创作 <span>↗</span>
          </Link>
        </div>
        <div className="hero-note">
          <span className="tiny-star">✳</span>
          <p>
            Images. Ideas.
            <br />A little more imagination.
          </p>
          <small>THE CANVAS COLLECTION — 01</small>
        </div>
      </section>
      <section className="gallery-strip" aria-label="本地作品画廊">
        {gallery.map((item, i) => (
          <Link
            className="gallery-card"
            key={item.id}
            to={`/ArtRoom?prompt=${encodeURIComponent(item.prompt)}`}
          >
            <div className="art-image">
              <img src={item.image_url} alt={item.title} />
              <span className="image-index">0{i + 1}</span>
              <span className="image-arrow">↗</span>
            </div>
            <div className="gallery-caption">
              <div>
                <span className="eyebrow">{item.category}</span>
                <h3>{item.title}</h3>
              </div>
              <span>↗</span>
            </div>
          </Link>
        ))}
      </section>
      <section className="home-bottom">
        <p>看见不同，也创造不同。</p>
        <Link to="/journal">
          阅读视觉手记 <span>↗</span>
        </Link>
      </section>
    </main>
  );
}
