function nauticalDividerSvg() {
  return `
  <svg class="rm-plaque-divider" viewBox="0 0 260 18" width="260" height="18" aria-hidden="true">
    <g fill="none" stroke="#8b6d46" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 9 H104 M156 9 H256" stroke-dasharray="6 5" />
      <circle cx="130" cy="9" r="5" fill="#f4d36b" stroke="#231e22" stroke-width="2" />
      <path d="M116 9 L123 5 L123 13 Z M144 9 L137 5 L137 13 Z" fill="#ad3b35" stroke="#231e22" stroke-width="1.6" />
    </g>
  </svg>
`
}

function reverseMountainSvg() {
  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 480" class="rm-svg rm-svg--ascent" aria-hidden="true">
    <defs>
      <radialGradient id="rm-ascent-sky-glow" cx="50%" cy="22%" r="48%">
        <stop offset="0%" stop-color="#f4d36b" stop-opacity="0.72" />
        <stop offset="48%" stop-color="#faf1da" stop-opacity="0.32" />
        <stop offset="100%" stop-color="#faf1da" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="rm-ascent-water" x1="50%" y1="100%" x2="50%" y2="0%">
        <stop offset="0%" stop-color="#1c4c66" />
        <stop offset="48%" stop-color="#266780" />
        <stop offset="86%" stop-color="#4aa0b8" />
        <stop offset="100%" stop-color="#8ed5df" />
      </linearGradient>
    </defs>

    <!-- Warm golden Grand Line summit halo & hand-inked sunburst rays -->
    <ellipse cx="340" cy="108" rx="190" ry="118" fill="url(#rm-ascent-sky-glow)" />
    <g stroke="#f4d36b" stroke-width="3.2" stroke-linecap="round" opacity="0.88">
      <path d="M340 62 V24" />
      <path d="M308 69 L282 34" />
      <path d="M372 69 L398 34" />
      <path d="M276 88 L236 62" />
      <path d="M404 88 L444 62" />
      <path d="M254 114 L214 98" />
      <path d="M426 114 L466 98" />
    </g>

    <!-- Drifting storybook clouds behind the Red Line peaks -->
    <g class="rm-cloud rm-cloud--left" stroke="#231e22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M44 104 Q38 80 64 76 Q76 54 108 60 Q130 48 152 68 Q176 70 176 92 Q188 106 168 116 H52 Q36 114 44 104 Z" fill="#faf1da" />
      <path d="M54 110 H166" stroke="#efe0bd" stroke-width="5" />
    </g>
    <g class="rm-cloud rm-cloud--right" stroke="#231e22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M500 94 Q496 72 520 68 Q536 46 566 54 Q590 42 612 62 Q638 66 636 88 Q646 102 626 110 H508 Q494 106 500 94 Z" fill="#faf1da" />
      <path d="M510 104 H624" stroke="#efe0bd" stroke-width="5" />
    </g>

    <!-- Distant Red Line background ridges -->
    <g stroke="#231e22" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 296 L64 166 L112 204 L162 116 L240 240 L240 420 H8 Z" fill="#8b2c27" />
      <path d="M672 296 L618 164 L568 206 L516 118 L440 240 L440 420 H672 Z" fill="#8b2c27" />
    </g>

    <!-- Towering left Red Line mountain crag -->
    <g stroke="#231e22" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M16 458 L46 254 L94 218 L138 112 L192 52 L248 116 L288 86 L256 266 L210 458 Z" fill="#ad3b35" />
      <path d="M138 112 L192 52 L174 174 L126 238 L94 218 Z" fill="#c95948" stroke="none" />
      <path d="M192 52 L248 116 L288 86 L256 266 L210 458 L160 458 L206 250 L214 146 Z" fill="#8b2c27" stroke="none" />
      <path d="M16 458 L46 254 L94 218 L138 112 L192 52 L248 116 L288 86 L256 266 L210 458 Z" fill="none" />
      <!-- Hand-inked geological strata lines -->
      <path d="M86 240 L146 202 L190 218 M62 324 L132 288 L178 302 M116 160 L166 132 M44 388 L118 358" fill="none" stroke-width="2.6" />
    </g>

    <!-- Towering right Red Line mountain crag -->
    <g stroke="#231e22" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M664 458 L634 252 L584 214 L540 108 L488 48 L430 116 L392 86 L424 266 L470 458 Z" fill="#ad3b35" />
      <path d="M488 48 L540 108 L506 188 L468 148 L430 116 Z" fill="#c95948" stroke="none" />
      <path d="M392 86 L430 116 L468 232 L516 458 L470 458 L424 266 Z" fill="#8b2c27" stroke="none" />
      <path d="M664 458 L634 252 L584 214 L540 108 L488 48 L430 116 L392 86 L424 266 L470 458 Z" fill="none" />
      <!-- Hand-inked geological strata lines -->
      <path d="M594 236 L534 198 L490 214 M618 320 L548 284 L502 298 M562 158 L514 130 M634 386 L562 354" fill="none" stroke-width="2.6" />
    </g>

    <!-- Stepped stone retaining walls framing the upward canal -->
    <g stroke="#231e22" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M276 84 L296 84 L212 464 L172 464 Z" fill="#dcc699" />
      <path d="M384 84 L404 84 L508 464 L468 464 Z" fill="#c58b53" />
      <path d="M268 134 H288 M254 188 H276 M240 242 H262 M224 298 H248 M208 354 H234 M192 412 H220" fill="none" stroke-width="2.4" />
      <path d="M392 134 H412 M404 188 H426 M418 242 H440 M432 298 H456 M446 354 H472 M460 412 H488" fill="none" stroke-width="2.4" />
    </g>

    <!-- Steep central upward waterfall canal -->
    <path d="M294 84 H386 L472 466 H208 Z" fill="url(#rm-ascent-water)" stroke="#231e22" stroke-width="3.4" stroke-linejoin="round" />

    <!-- Animated upward water currents (drawn bottom-to-top so negative dashoffset climbs UP) -->
    <g fill="none" stroke-linecap="round">
      <path class="rm-waterfall-stream rm-waterfall-stream--up" d="M260 462 C276 364 294 236 312 88" stroke="#7bc4d4" stroke-width="9" stroke-dasharray="28 20" opacity="0.88" />
      <path class="rm-waterfall-stream rm-waterfall-stream--up" d="M420 462 C402 362 386 234 368 88" stroke="#7bc4d4" stroke-width="9" stroke-dasharray="28 20" opacity="0.88" />
      <path class="rm-waterfall-stream rm-waterfall-stream--up-fast" d="M306 466 C316 358 324 226 330 84" stroke="#faf1da" stroke-width="5" stroke-dasharray="18 14" opacity="0.92" />
      <path class="rm-waterfall-stream rm-waterfall-stream--up-fast" d="M374 466 C364 358 356 226 350 84" stroke="#faf1da" stroke-width="5" stroke-dasharray="18 14" opacity="0.92" />
      <path class="rm-waterfall-stream rm-waterfall-stream--up-slow" d="M340 466 C334 350 346 220 340 82" stroke="#c2e5eb" stroke-width="4" stroke-dasharray="12 12" opacity="0.9" />
      <path class="rm-waterfall-stream rm-waterfall-stream--up-slow" d="M234 460 C258 368 278 248 298 92" stroke="#c2e5eb" stroke-width="3.6" stroke-dasharray="12 12" opacity="0.82" />
    </g>

    <!-- Churning summit crest foam clouds -->
    <g class="rm-foam-pulse rm-foam-pulse--summit" stroke="#231e22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M276 92 Q284 70 308 76 Q324 58 344 70 Q366 56 382 76 Q402 72 406 94 Q382 104 340 100 Q298 104 276 92 Z" fill="#faf1da" />
      <path d="M294 94 Q340 84 388 94" fill="none" stroke="#c2e5eb" stroke-width="3.6" />
    </g>

    <!-- Ornate cream-and-gold Grand Line Canal Entrance Gate straddling the base canal -->
    <g stroke="#231e22" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
      <!-- Left pillar -->
      <rect x="166" y="346" width="54" height="114" rx="4" fill="#efe0bd" />
      <rect x="158" y="330" width="70" height="18" rx="3" fill="#dcc699" />
      <rect x="162" y="438" width="62" height="22" rx="3" fill="#c58b53" />
      <path d="M184 358 V426 M202 358 V426" fill="none" stroke="#9c825c" stroke-width="2.6" />
      <path d="M193 292 C176 292 172 314 182 328 H204 C214 314 210 292 193 292 Z" fill="#f4d36b" />
      <circle cx="193" cy="285" r="5" fill="#f4d36b" />

      <!-- Right pillar -->
      <rect x="460" y="346" width="54" height="114" rx="4" fill="#efe0bd" />
      <rect x="452" y="330" width="70" height="18" rx="3" fill="#dcc699" />
      <rect x="456" y="438" width="62" height="22" rx="3" fill="#c58b53" />
      <path d="M478 358 V426 M496 358 V426" fill="none" stroke="#9c825c" stroke-width="2.6" />
      <path d="M487 292 C470 292 466 314 476 328 H498 C508 314 504 292 487 292 Z" fill="#f4d36b" />
      <circle cx="487" cy="285" r="5" fill="#f4d36b" />

      <!-- Sweeping open cream-and-gold archway lintel (leaves central canal open for water & Sunny) -->
      <path d="M188 330 C216 296 274 286 340 286 C406 286 464 296 492 330 L470 344 C446 318 398 308 340 308 C282 308 234 318 210 344 Z" fill="#efe0bd" />
      <path d="M206 324 C236 298 284 291 340 291 C396 291 444 298 474 324" fill="none" stroke="#f4d36b" stroke-width="6.5" />
      <path d="M214 334 C244 310 290 302 340 302 C390 302 436 310 466 334" fill="none" stroke="#231e22" stroke-width="2.2" />

      <!-- Central crimson-and-gold compass crest medallion on gate crown -->
      <circle cx="340" cy="296" r="20" fill="#f4d36b" />
      <circle cx="340" cy="296" r="13" fill="#ad3b35" />
      <path d="M340 285 L344 293 L351 296 L344 299 L340 307 L336 299 L329 296 L336 293 Z" fill="#faf1da" stroke-width="1.8" />
    </g>

    <!-- Churning sea foam clouds surging around the gate entrance -->
    <g class="rm-foam-pulse rm-foam-pulse--base" stroke="#231e22" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M116 464 Q124 434 156 440 Q176 418 206 436 Q230 426 254 446 Q278 434 304 448 Q340 434 374 448 Q404 434 428 446 Q452 426 476 436 Q506 418 526 440 Q558 434 566 464 Q444 476 340 472 Q236 476 116 464 Z" fill="#faf1da" />
      <path d="M158 456 Q220 444 282 458 M398 458 Q460 444 522 456" fill="none" stroke="#c2e5eb" stroke-width="4" />
    </g>
  </svg>
`
}

function laboonWelcomeSvg() {
  return `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 480" class="rm-svg rm-svg--laboon" aria-hidden="true">
    <defs>
      <linearGradient id="rm-laboon-water" x1="50%" y1="0%" x2="50%" y2="100%">
        <stop offset="0%" stop-color="#8ed5df" />
        <stop offset="38%" stop-color="#4aa0b8" />
        <stop offset="100%" stop-color="#1c4c66" />
      </linearGradient>
      <linearGradient id="rm-laboon-pool" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#2b758f" />
        <stop offset="60%" stop-color="#1d566f" />
        <stop offset="100%" stop-color="#143f56" />
      </linearGradient>
      <radialGradient id="rm-laboon-lighthouse-glow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#f4d36b" stop-opacity="0.95" />
        <stop offset="45%" stop-color="#f4d36b" stop-opacity="0.4" />
        <stop offset="100%" stop-color="#f4d36b" stop-opacity="0" />
      </radialGradient>
    </defs>

    <!-- Drifting storybook clouds -->
    <g class="rm-cloud rm-cloud--left" stroke="#231e22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M214 68 Q210 46 234 44 Q252 24 282 32 Q306 24 322 46 Q344 48 342 68 Q348 80 328 84 H222 Q208 80 214 68 Z" fill="#faf1da" />
    </g>

    <!-- Red Line background cliff wall on the left -->
    <g stroke="#231e22" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M10 356 L14 48 L88 22 L152 68 L226 146 L252 262 L188 358 Z" fill="#ad3b35" />
      <path d="M14 48 L88 22 L114 96 L48 144 Z" fill="#c95948" stroke="none" />
      <path d="M152 68 L226 146 L252 262 L188 358 L142 358 L156 174 Z" fill="#8b2c27" stroke="none" />
      <path d="M10 356 L14 48 L88 22 L152 68 L226 146 L252 262 L188 358 Z" fill="none" />
      <path d="M26 178 L78 156 M18 258 L62 238 M168 182 L218 206" fill="none" stroke-width="2.5" />
    </g>

    <!-- Cascading downward descent waterfall from Reverse Mountain -->
    <path d="M46 42 H136 L176 346 H34 Z" fill="url(#rm-laboon-water)" stroke="#231e22" stroke-width="3.4" stroke-linejoin="round" />

    <!-- Animated downward water currents (drawn top-to-bottom so negative dashoffset plunges DOWN) -->
    <g fill="none" stroke-linecap="round">
      <path class="rm-waterfall-stream rm-waterfall-stream--down" d="M68 48 C62 150 56 246 54 342" stroke="#faf1da" stroke-width="6.5" stroke-dasharray="28 20" opacity="0.92" />
      <path class="rm-waterfall-stream rm-waterfall-stream--down" d="M114 48 C126 150 138 246 148 342" stroke="#faf1da" stroke-width="6.5" stroke-dasharray="28 20" opacity="0.92" />
      <path class="rm-waterfall-stream rm-waterfall-stream--down-fast" d="M92 46 C94 150 98 246 102 344" stroke="#c2e5eb" stroke-width="5.5" stroke-dasharray="18 14" opacity="0.95" />
      <path class="rm-waterfall-stream rm-waterfall-stream--down-fast" d="M52 54 C46 154 44 246 42 340" stroke="#c2e5eb" stroke-width="4" stroke-dasharray="18 14" opacity="0.88" />
      <path class="rm-waterfall-stream rm-waterfall-stream--down-slow" d="M126 54 C138 156 152 246 162 340" stroke="#7bc4d4" stroke-width="4.5" stroke-dasharray="12 12" opacity="0.88" />
    </g>

    <!-- Twin Capes rocky headland + Iconic Red & Cream Striped Lighthouse -->
    <g stroke="#231e22" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
      <!-- Headland cliff outcrop -->
      <path d="M188 312 L212 254 L260 238 L314 252 L340 314 Z" fill="#c58b53" />
      <path d="M212 254 L260 238 L244 308 L194 312 Z" fill="#dcc699" stroke="none" />
      <path d="M188 312 L212 254 L260 238 L314 252 L340 314 Z" fill="none" />
    </g>

    <!-- Lighthouse glowing beacon halo -->
    <circle class="rm-lighthouse-glow" cx="262" cy="96" r="56" fill="url(#rm-laboon-lighthouse-glow)" />

    <g stroke="#231e22" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <!-- Striped tapering lighthouse tower -->
      <path d="M236 248 L244 114 H280 L288 248 Z" fill="#faf1da" />
      <path d="M242 150 H282 L284 180 H240 Z" fill="#ad3b35" stroke="none" />
      <path d="M238 210 H286 L288 242 H236 Z" fill="#ad3b35" stroke="none" />
      <path d="M236 248 L244 114 H280 L288 248 Z" fill="none" />
      <path d="M242 150 H282 M240 180 H284 M238 210 H286" fill="none" stroke-width="2.4" />
      <!-- Porthole & arched keeper door -->
      <circle cx="262" cy="165" r="5" fill="#142d40" />
      <path d="M254 248 V226 C254 220 270 220 270 226 V248 Z" fill="#142d40" />
      <!-- Gallery deck & lantern chamber -->
      <rect x="234" y="108" width="56" height="8" rx="2" fill="#dcc699" />
      <rect x="247" y="84" width="30" height="24" rx="2" fill="#f4d36b" />
      <path d="M255 84 V108 M269 84 V108" fill="none" stroke-width="2" />
      <!-- Crimson cupola roof -->
      <path d="M242 84 L262 60 L282 84 Z" fill="#ad3b35" />
      <path d="M262 60 V50" fill="none" stroke-width="3" />
      <circle cx="262" cy="48" r="3" fill="#f4d36b" />
    </g>

    <!-- Grand Line Sea Pool (open area on left-center for Thousand Sunny) -->
    <path d="M16 346 Q180 318 360 330 Q540 316 686 346 V462 H16 Z" fill="url(#rm-laboon-pool)" stroke="#231e22" stroke-width="3.6" stroke-linejoin="round" />

    <!-- Animated waterfall splash-pool foam -->
    <g class="rm-splash-foam" stroke="#231e22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22 356 Q28 326 60 334 Q78 310 106 330 Q128 312 152 332 Q180 322 190 352 Q162 368 106 364 Q50 368 22 356 Z" fill="#faf1da" />
      <path d="M44 352 Q104 342 168 352" fill="none" stroke="#c2e5eb" stroke-width="3.5" />
    </g>

    <!-- Laboon the Island Whale (breaching happily on the right, facing left toward Sunny) -->
    <g class="rm-laboon-group">
      <!-- Animated twin-arc blowhole water spout -->
      <g class="rm-spout" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M484 128 Q472 72 426 54" stroke="#231e22" stroke-width="10" />
        <path d="M484 128 Q472 72 426 54" stroke="#c2e5eb" stroke-width="6" />
        <path d="M490 128 Q514 68 564 58" stroke="#231e22" stroke-width="10" />
        <path d="M490 128 Q514 68 564 58" stroke="#faf1da" stroke-width="6" />
        <circle class="rm-spout-drop" cx="412" cy="56" r="5" fill="#faf1da" stroke="#231e22" stroke-width="2.4" />
        <circle class="rm-spout-drop" cx="578" cy="64" r="5" fill="#c2e5eb" stroke="#231e22" stroke-width="2.4" />
        <circle class="rm-spout-drop" cx="444" cy="40" r="3.5" fill="#faf1da" stroke="#231e22" stroke-width="2" />
        <circle class="rm-spout-drop" cx="534" cy="42" r="3.5" fill="#faf1da" stroke="#231e22" stroke-width="2" />
      </g>

      <!-- Main whale body & domed head -->
      <g stroke="#231e22" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round">
        <path
          d="M352 406 C320 356 312 248 338 178 C362 116 442 108 518 124 C598 140 658 206 668 294 C674 342 666 382 652 408 Z"
          fill="#4a687d"
        />
        <!-- Upper dome highlight & lower cel-shaded shadow -->
        <path d="M366 174 C394 128 458 122 522 138 C462 146 404 166 366 174 Z" fill="#64859c" stroke="none" />
        <path d="M518 124 C598 140 658 206 668 294 C674 342 666 382 652 408 H522 C568 342 582 232 518 124 Z" fill="#354f61" stroke="none" />
        <!-- Re-stroke clean body silhouette over cel-shading -->
        <path
          d="M352 406 C320 356 312 248 338 178 C362 116 442 108 518 124 C598 140 658 206 668 294 C674 342 666 382 652 408 Z"
          fill="none"
        />

        <!-- Grooved cream-parchment whale belly & chin -->
        <path
          d="M348 398 C338 364 334 342 356 334 C406 322 468 330 500 356 C518 372 522 392 516 406 Z"
          fill="#e7dcc2"
        />
        <path d="M356 356 Q418 346 482 366 M362 378 Q420 368 492 388 M374 398 Q428 390 488 402" fill="none" stroke="#8c7b62" stroke-width="2.6" />

        <!-- Happy wide grin -->
        <path d="M332 326 Q388 352 456 324" fill="none" stroke="#231e22" stroke-width="4" />
        <path d="M446 318 Q458 324 458 334" fill="none" stroke="#231e22" stroke-width="3.2" />

        <!-- Expressive warm whale eye -->
        <circle cx="384" cy="288" r="14" fill="#faf1da" stroke-width="3.4" />
        <circle cx="381" cy="288" r="8.5" fill="#231e22" stroke="none" />
        <circle cx="377" cy="284" r="3" fill="#faf1da" stroke="none" />
        <path d="M366 270 Q384 260 402 272" fill="none" stroke-width="3" />

        <!-- Stubby joyful flipper -->
        <path d="M518 334 C548 320 584 328 594 352 C576 372 536 372 514 356 Z" fill="#4a687d" />

        <!-- Unmistakable Red Line crisscross battle scars across Laboon's brow & nose -->
        <g fill="#c8b3a6" stroke="#231e22" stroke-width="2.6">
          <path d="M338 228 L374 268 L365 276 L330 236 Z" />
          <path d="M368 224 L334 266 L342 274 L376 232 Z" />
          <path d="M494 238 L536 286 L526 294 L484 246 Z" />
          <path d="M532 238 L488 286 L498 294 L542 246 Z" />
          <path d="M342 248 L354 244 M350 258 L362 254 M502 262 L516 258 M512 274 L526 270" fill="none" stroke-width="2" />
        </g>

        <!-- Luffy's hand-painted Straw Hat Jolly Roger on Laboon's forehead -->
        <g transform="translate(432 212)">
          <!-- Crossed bones -->
          <g fill="#faf1da" stroke="#231e22" stroke-width="3">
            <path d="M-42 -26 L42 26 M42 -26 L-42 26" stroke="#231e22" stroke-width="11" />
            <path d="M-42 -26 L42 26 M42 -26 L-42 26" stroke="#faf1da" stroke-width="5.5" />
            <circle cx="-44" cy="-28" r="5.5" />
            <circle cx="-38" cy="-33" r="5.5" />
            <circle cx="44" cy="-28" r="5.5" />
            <circle cx="38" cy="-33" r="5.5" />
            <circle cx="-44" cy="28" r="5.5" />
            <circle cx="-38" cy="33" r="5.5" />
            <circle cx="44" cy="28" r="5.5" />
            <circle cx="38" cy="33" r="5.5" />
          </g>
          <!-- Smiling skull & jaw -->
          <circle cx="0" cy="-2" r="24" fill="#faf1da" stroke="#231e22" stroke-width="3.2" />
          <path d="M-15 16 V28 Q0 34 15 28 V16 Z" fill="#faf1da" stroke="#231e22" stroke-width="3" />
          <path d="M-14 22 H14 M-7 17 V29 M0 17 V30 M7 17 V29" fill="none" stroke="#231e22" stroke-width="2.2" />
          <circle cx="-9" cy="-2" r="5.2" fill="#231e22" stroke="none" />
          <circle cx="9" cy="-2" r="5.2" fill="#231e22" stroke="none" />
          <path d="M0 5 L-3.5 11 H3.5 Z" fill="#231e22" stroke="none" />
          <!-- Iconic yellow Straw Hat with crimson ribbon -->
          <path d="M-23 -12 C-22 -36 22 -36 23 -12 Z" fill="#f4d36b" stroke="#231e22" stroke-width="3" />
          <path d="M-22 -14 H22" stroke="#ad3b35" stroke-width="6.5" stroke-linecap="butt" />
          <path d="M-22 -17 H22 M-22 -11 H22" stroke="#231e22" stroke-width="2" />
          <path d="M-36 -10 Q0 -16 36 -10 Q0 -4 -36 -10 Z" fill="#f4d36b" stroke="#231e22" stroke-width="3" />
        </g>
      </g>
    </g>

    <!-- Rolling Grand Line sea waves & frothy foam collar around Laboon -->
    <g stroke="#231e22" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
      <path
        d="M16 408 Q76 388 136 406 Q196 388 256 406 Q316 384 378 402 Q438 386 496 402 Q556 386 616 402 Q654 392 686 406 V462 H16 Z"
        fill="#1c4c66"
      />
      <path d="M294 402 Q340 384 394 402 Q446 384 498 402 Q548 384 602 402 Q646 388 682 406 Q632 422 574 416 Q506 426 438 416 Q364 424 294 402 Z" fill="#faf1da" />
      <path d="M46 434 Q124 420 202 436 M246 444 Q336 428 424 444 M468 438 Q562 424 648 440" fill="none" stroke="#c2e5eb" stroke-width="3.5" />
    </g>
  </svg>
`
}

function buildPlaque(
  doc: Document,
  config: {
    readonly ariaLabel: string
    readonly eyebrow: string
    readonly title: string
    readonly copy: string
    readonly cue: string
  },
): HTMLElement {
  const plaque = doc.createElement('div')
  plaque.className = 'rm-plaque voyage-card'
  plaque.setAttribute('role', 'region')
  plaque.setAttribute('aria-label', config.ariaLabel)

  const eyebrow = doc.createElement('p')
  eyebrow.className = 'rm-plaque-eyebrow'
  eyebrow.textContent = config.eyebrow

  const title = doc.createElement('h3')
  title.className = 'rm-plaque-title'
  title.textContent = config.title

  const dividerWrap = doc.createElement('div')
  dividerWrap.className = 'rm-plaque-divider-wrap'
  dividerWrap.setAttribute('aria-hidden', 'true')
  dividerWrap.innerHTML = nauticalDividerSvg()

  const copy = doc.createElement('p')
  copy.className = 'rm-plaque-copy'
  copy.textContent = config.copy

  const cue = doc.createElement('p')
  cue.className = 'rm-plaque-cue'
  cue.textContent = config.cue

  plaque.append(eyebrow, title, dividerWrap, copy, cue)
  return plaque
}

/**
 * Build the hand-drawn Reverse Mountain Ascent stage containing the Red Line peaks,
 * ornate entrance gate, animated upward canal waterfall, ship anchor, and logbook plaque.
 */
export function buildReverseMountainStage(doc: Document): HTMLElement {
  const stage = doc.createElement('div')
  stage.className = 'rm-stage rm-stage--ascent'
  stage.dataset.reverseMountain = 'ascent'

  const layout = doc.createElement('div')
  layout.className = 'rm-stage-layout rm-stage-layout--ascent'

  const scene = doc.createElement('div')
  scene.className = 'rm-scene rm-scene--ascent'
  scene.setAttribute('aria-hidden', 'true')
  scene.innerHTML = reverseMountainSvg()

  const anchor = doc.createElement('div')
  anchor.className = 'rm-ship-anchor rm-ship-anchor--ascent'
  anchor.dataset.shipAnchor = 'ascent'
  scene.append(anchor)

  const plaque = buildPlaque(doc, {
    ariaLabel: 'Reverse Mountain ascent',
    eyebrow: 'Red Line · Reverse Mountain',
    title: 'Climbing Reverse Mountain',
    copy: 'Riding the upward current through the Twin Capes canal to enter the Grand Line.',
    cue: 'Riding the current over the summit to Twin Capes…',
  })

  layout.append(scene, plaque)
  stage.append(layout)
  return stage
}

/**
 * Build the Twin Capes & Laboon Grand Line Welcome stage featuring the downward descent
 * waterfall, Twin Capes lighthouse, breaching Laboon with Straw Hat Jolly Roger, and plaque.
 */
export function buildLaboonWelcomeStage(doc: Document): HTMLElement {
  const stage = doc.createElement('div')
  stage.className = 'rm-stage rm-stage--laboon'
  stage.dataset.reverseMountain = 'laboon'

  const layout = doc.createElement('div')
  layout.className = 'rm-stage-layout rm-stage-layout--laboon'

  const plaque = buildPlaque(doc, {
    ariaLabel: 'Welcome to the Grand Line',
    eyebrow: 'Twin Capes · Grand Line Entrance',
    title: 'Welcome to the Grand Line!',
    copy: 'You’ve cleared Reverse Mountain and met Laboon at the mouth of the Grand Line. Follow your Log Pose ahead to sail through each island of Joshua’s experience.',
    cue: 'Scroll down ↓ to reach the first Wanted Poster island',
  })

  const scene = doc.createElement('div')
  scene.className = 'rm-scene rm-scene--laboon'
  scene.setAttribute('aria-hidden', 'true')
  scene.innerHTML = laboonWelcomeSvg()

  const anchor = doc.createElement('div')
  anchor.className = 'rm-ship-anchor rm-ship-anchor--laboon'
  anchor.dataset.shipAnchor = 'laboon'
  scene.append(anchor)

  layout.append(plaque, scene)
  stage.append(layout)
  return stage
}
