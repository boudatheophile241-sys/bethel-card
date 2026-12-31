'use client'

import { useEffect } from 'react'

/**
 * Apparition au défilement des éléments marqués data-reveal (ou des enfants de
 * data-reveal="liste"). Le contenu est dans le HTML et visible sans script :
 * seuls les éléments encore sous l'écran sont masqués, puis révélés une fois.
 * Rien ne bouge si le visiteur a demandé moins d'animations.
 */
export function RevealOnScroll() {
  useEffect(() => {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const waiting = new Set<Element>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue
          e.target.classList.remove('a-venir')
          waiting.delete(e.target)
          observer.unobserve(e.target)
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    // Lecture de toutes les positions d'abord, écriture ensuite : un seul calcul
    // de mise en page, important sur un téléphone lent.
    const below = [...document.querySelectorAll('[data-reveal]')].filter((el) => el.getBoundingClientRect().top > innerHeight)
    for (const el of below) {
      el.classList.add('a-venir')
      waiting.add(el)
      observer.observe(el)
    }
    // Scène animée encore sous l'écran : elle repart du début une fois visible.
    const scene = document.querySelector('[data-scene]')
    const sceneObserver = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return
        e.target.classList.remove('en-attente')
        sceneObserver.disconnect()
      },
      { threshold: 0.35 },
    )
    if (scene) {
      const box = scene.getBoundingClientRect()
      if (box.top + box.height * 0.35 > innerHeight) {
        scene.classList.add('en-attente')
        waiting.add(scene)
        sceneObserver.observe(scene)
      }
    }
    // Impression ou export PDF : tout doit être visible.
    const showAll = () => waiting.forEach((el) => el.classList.remove('a-venir', 'en-attente'))
    addEventListener('beforeprint', showAll)
    return () => {
      removeEventListener('beforeprint', showAll)
      observer.disconnect()
      sceneObserver.disconnect()
      showAll()
    }
  }, [])
  return null
}
