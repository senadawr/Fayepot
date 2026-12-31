(function () {
  "use strict";

  var canvas = document.getElementById("lily");
  var photoOrbit = document.querySelector(".photo-orbit");
  var introScreen = document.getElementById("intro-screen");
  var fullscreenPrompt = document.getElementById("fullscreen-prompt");
  var introCopy = document.getElementById("intro-copy");
  var introLineOne = document.getElementById("intro-line-one");
  var introLineTwo = document.getElementById("intro-line-two");
  var beginSiteButton = document.getElementById("begin-site");
  var introStatus = document.getElementById("intro-status");
  var introTypingDone = false;
  var introPhotosReady = false;
  var introPhotoFailures = 0;
  var introPending = true;
  var introOpening = false;
  var introHasOpened = false;
  var experienceStarted = false;
  var orbitCards = Array.prototype.map.call(document.querySelectorAll(".photo-slot"), function (element, index, cards) {
    return {
      element: element,
      face: element.querySelector(".photo-face"),
      phase: -Math.PI / 2 + index * Math.PI * 2 / cards.length,
      tilt: (index % 3 - 1) * 2,
      behind: null
    };
  });
  var soundButton = document.getElementById("sound");
  var soundLabel = document.getElementById("sound-label");
  var noteDialog = document.getElementById("note-dialog");
  var photoDialog = document.getElementById("photo-dialog");
  var flipPhotoButton = document.getElementById("flip-photo");
  var headline = document.getElementById("headline");
  var heroActions = document.getElementById("hero-actions");
  var finishedReadingButton = document.getElementById("finished-reading");
  var courtPrompt = document.getElementById("court-prompt");
  var courtConfirmation = document.getElementById("court-confirmation");
  var courtQuestion = document.getElementById("court-question");
  var courtGreeting = document.getElementById("court-greeting");
  var courtQuestionText = document.getElementById("court-question-text");
  var courtReply = document.getElementById("court-reply");
  var courtHomeButton = document.getElementById("court-home");
  var courtYesButton = document.getElementById("court-yes");
  var courtNoButton = document.getElementById("court-no");
  var timerDays = document.getElementById("timer-days");
  var timerClock = document.getElementById("timer-clock");
  var timerStartTime = Date.parse("2025-12-31T21:36:00+08:00");
  var activePhoto = null;
  var hasFlippedPhoto = false;
  var courtStage = "home";
  var courtTransitioning = false;
  var photoOrigin = null;
  var photoTarget = null;
  var photoAnimation = null;
  var noteAnimation = null;
  var lilyPlacementAnimation = 0;
  var lilyPlacementDone = null;
  var timerInterval = 0;
  var audioReady = false;
  var audioGestureRetried = false;
  var dragging = false;
  var dragPointer = -1;
  var lastX = 0;
  var pageHidden = document.hidden;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var motionDuration = reducedMotion ? 1 : 420;
  var orbitFrame = 0;
  var orbitLastFrame = 0;
  var orbitElapsed = 0;
  var orbitGeometry = { centerX: 0, centerY: 0, radiusX: 0, radiusY: 0 };

  function placeLily() {
    var interruptedDone = null;
    if (lilyPlacementAnimation) {
      window.cancelAnimationFrame(lilyPlacementAnimation);
      lilyPlacementAnimation = 0;
      interruptedDone = lilyPlacementDone;
      lilyPlacementDone = null;
    }
    var mobile = window.innerWidth <= 760;
    var courtReveal = document.body.classList.contains("court-reveal");
    Lily.setPlacement(
      courtReveal ? (mobile ? 0.14 : 0.23) : (mobile ? 0.5 : 0.65),
      courtReveal ? 0.5 : (mobile ? 0.6 : 0.53),
      courtReveal ? 1.12 : 1
    );
    Lily.resize();
    layoutPhotoOrbit();
    updatePhotoOrbitPlayback();
    if (interruptedDone) interruptedDone();
  }

  function animateLilyToCourt(done) {
    var mobile = window.innerWidth <= 760;
    var from = mobile ? { x: 0.5, y: 0.6, scale: 1 } : { x: 0.65, y: 0.53, scale: 1 };
    var to = mobile ? { x: 0.14, y: 0.5, scale: 1.12 } : { x: 0.23, y: 0.5, scale: 1.12 };
    if (reducedMotion) {
      Lily.setPlacement(to.x, to.y, to.scale);
      done();
      return;
    }
    lilyPlacementDone = done;
    var startedAt = 0;
    function move(now) {
      if (!startedAt) startedAt = now;
      var progress = clamp((now - startedAt) / 1200, 0, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      Lily.setPlacement(
        from.x + (to.x - from.x) * eased,
        from.y + (to.y - from.y) * eased,
        from.scale + (to.scale - from.scale) * eased
      );
      if (progress < 1) {
        lilyPlacementAnimation = window.requestAnimationFrame(move);
      } else {
        lilyPlacementAnimation = 0;
        var completed = lilyPlacementDone;
        lilyPlacementDone = null;
        if (completed) completed();
      }
    }
    lilyPlacementAnimation = window.requestAnimationFrame(move);
  }

  function updateLilyPaused() {
    Lily.setPaused(pageHidden || noteDialog.open || photoDialog.open);
    updatePhotoOrbitPlayback();
    updateTimerPlayback();
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function composeTransform(base, x, y, scaleX, scaleY, rotation) {
    return "translate(" + x + "px, " + y + "px) " + base + " rotate(" + rotation +
      "deg) scale(" + scaleX + ", " + scaleY + ")";
  }

  function updateIntroReadiness() {
    if (!introTypingDone) return;
    beginSiteButton.hidden = false;
    beginSiteButton.disabled = !introPhotosReady;
    introStatus.hidden = introPhotosReady && !introPhotoFailures;

    if (!introPhotosReady) {
      introStatus.textContent = "Getting our photos ready…";
    } else if (introPhotoFailures) {
      introStatus.textContent = "Some photos could not be prepared. You can still continue.";
    }
  }

  function waitForIntroPhoto(image) {
    var loaded = image.complete
      ? Promise.resolve()
      : new Promise(function (resolve, reject) {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", function () {
          reject(new Error("Could not load " + image.currentSrc));
        }, { once: true });
      });

    return loaded.then(function () {
      if (!image.naturalWidth) throw new Error("Could not load " + image.currentSrc);
      return typeof image.decode === "function" ? image.decode() : undefined;
    });
  }

  function prepareIntroPhotos() {
    var images = Array.prototype.slice.call(document.querySelectorAll(".photo-slot img"));
    if (!images.length) {
      introPhotosReady = true;
      updateIntroReadiness();
      return;
    }

    Promise.all(images.map(function (image) {
      return waitForIntroPhoto(image).then(function () {
        return true;
      }, function () {
        introPhotoFailures += 1;
        return false;
      });
    })).then(function () {
      introPhotosReady = true;
      updateIntroReadiness();
    });
  }

  function startIntroTyping() {
    function typeLine(element, text, index, done) {
      if (index >= text.length) {
        done();
        return;
      }
      element.textContent = text.slice(0, index + 1);
      var pause = /[,!.?]/.test(text.charAt(index)) ? 150 : 52;
      window.setTimeout(function () {
        typeLine(element, text, index + 1, done);
      }, pause);
    }

    typeLine(introLineOne, "Hi Faye,", 0, function () {
      window.setTimeout(function () {
        typeLine(introLineTwo, "I made something for you.", 0, function () {
          introTypingDone = true;
          updateIntroReadiness();
        });
      }, 260);
    });
  }

  function startShowFromKey(event) {
    if ((event.key !== "Enter" && event.key !== "F11") || event.repeat || experienceStarted) return;
    if (event.key === "Enter") event.preventDefault();
    experienceStarted = true;
    document.removeEventListener("keydown", startShowFromKey, true);
    document.body.classList.remove("awaiting-fullscreen");
    fullscreenPrompt.hidden = true;
    introCopy.hidden = false;
    Lily.start();
    prepareIntroPhotos();
    startIntroTyping();
    Sound.init({
      availability: function (available) {
        soundButton.hidden = !available;
      },
      state: updateSound
    });
    startSound();
    updateTimerPlayback();
    window.setTimeout(function () {
      window.addEventListener("pointerdown", retryAudioAfterGesture, { once: true });
      window.addEventListener("keydown", retryAudioAfterGesture, { once: true });
    }, 0);
  }

  function openExperience() {
    if (introOpening || introHasOpened || !introTypingDone || !introPhotosReady) return;
    introOpening = true;
    introPending = false;
    beginSiteButton.disabled = true;
    document.body.classList.remove("intro-active");
    updatePhotoOrbitPlayback();

    if (reducedMotion) {
      Lily.setBloom(1);
      Lily.setConstellation(1);
      introScreen.hidden = true;
      introOpening = false;
      introHasOpened = true;
      updatePhotoOrbitPlayback();
      return;
    }

    var elements = [
      document.querySelector(".top-timer"),
      soundButton,
      document.querySelector(".hero-copy"),
      document.querySelector(".hint")
    ].concat(orbitCards.map(function (card) {
      return card.element;
    }));
    var animations = [];
    var photoIndex = 0;

    elements.forEach(function (element) {
      if (!element || element.hidden || element.getClientRects().length === 0) return;
      var baseTransform = window.getComputedStyle(element).transform;
      if (baseTransform === "none") baseTransform = "matrix(1, 0, 0, 1, 0, 0)";
      var isPhoto = element.classList.contains("photo-slot");
      var delay = isPhoto ? photoIndex++ * 72 : 0;
      animations.push(element.animate([
        {
          transform: composeTransform(baseTransform, 0, 16, .96, .96, 0),
          opacity: 0
        },
        { transform: baseTransform, opacity: 1 }
      ], {
        duration: 760,
        delay: delay,
        easing: "cubic-bezier(.2,.8,.2,1)",
        fill: "both"
      }));
    });

    var introFade = introScreen.animate(
      [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-8px)" }],
      { duration: 560, easing: "ease-out", fill: "forwards" }
    );
    var bloomAnimation = new Promise(function (resolve) {
      var startedAt = 0;
      function bloomFrame(now) {
        if (!startedAt) startedAt = now;
        var progress = clamp((now - startedAt) / 1100, 0, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        Lily.setBloom(eased);
        Lily.setConstellation(eased);
        if (progress < 1) {
          window.requestAnimationFrame(bloomFrame);
          return;
        }
        Lily.setBloom(1);
        Lily.setConstellation(1);
        resolve();
      }
      window.requestAnimationFrame(bloomFrame);
    });

    Promise.all(animations.map(function (animation) {
      return animation.finished;
    }).concat([introFade.finished, bloomAnimation])).then(function () {
      animations.forEach(function (animation) {
        animation.cancel();
      });
      introScreen.hidden = true;
      introFade.cancel();
      introOpening = false;
      introHasOpened = true;
      updatePhotoOrbitPlayback();
    });
  }

  function photoOrbitShouldPause() {
    return introPending || introOpening || reducedMotion || pageHidden || noteDialog.open || photoDialog.open;
  }

  function updatePhotoLighting(card, event) {
    if (event.pointerType === "touch") return;
    var rect = card.element.getBoundingClientRect();
    var x = clamp((event.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
    var y = clamp((event.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
    card.face.style.setProperty("--tilt-x", (-y * 15).toFixed(2) + "deg");
    card.face.style.setProperty("--tilt-y", (x * 15).toFixed(2) + "deg");
    card.face.style.setProperty("--shine-x", ((x + 1) * 50).toFixed(1) + "%");
    card.face.style.setProperty("--shine-y", ((y + 1) * 50).toFixed(1) + "%");
    card.face.style.setProperty("--shine-angle", (125 + x * 35 + y * 18).toFixed(1) + "deg");
  }

  function resetPhotoLighting(card) {
    card.face.style.removeProperty("--tilt-x");
    card.face.style.removeProperty("--tilt-y");
    card.face.style.removeProperty("--shine-x");
    card.face.style.removeProperty("--shine-y");
    card.face.style.removeProperty("--shine-angle");
  }

  function updateTimer() {
    var seconds = Math.floor(Math.max(0, Date.now() - timerStartTime) / 1000);
    var days = Math.floor(seconds / 86400);
    var hours = Math.floor(seconds % 86400 / 3600);
    var minutes = Math.floor(seconds % 3600 / 60);
    var remainingSeconds = seconds % 60;
    function pad(value) {
      return value < 10 ? "0" + value : String(value);
    }
    timerDays.textContent = days.toLocaleString("en-US");
    timerClock.textContent = pad(hours) + ":" + pad(minutes) + ":" + pad(remainingSeconds);
  }

  function updateTimerPlayback() {
    if (!experienceStarted) return;
    if (!pageHidden) {
      updateTimer();
      if (!timerInterval) timerInterval = window.setInterval(updateTimer, 1000);
    } else if (timerInterval) {
      window.clearInterval(timerInterval);
      timerInterval = 0;
    }
  }

  function renderPhotoOrbit() {
    var speed = Math.PI * 2 / 36000;
    var tilt = -12 * Math.PI / 180;
    var cosine = Math.cos(tilt);
    var sine = Math.sin(tilt);
    orbitCards.forEach(function (card) {
      if (card.element === activePhoto) return;
      var angle = card.phase + orbitElapsed * speed;
      var pathX = orbitGeometry.radiusX * Math.cos(angle);
      var pathY = orbitGeometry.radiusY * Math.sin(angle);
      var x = pathX * cosine - pathY * sine;
      var y = pathX * sine + pathY * cosine;
      var bob = reducedMotion ? 0 : Math.sin(orbitElapsed * Math.PI * 2 / 5200 + card.phase) * 6;
      var tilt = card.tilt + Math.sin(angle) * 2;
      var behind = y < 0;
      card.element.style.transform = "translate(calc(-50% + " + x.toFixed(2) + "px), calc(-50% + " + (y + bob).toFixed(2) + "px)) rotate(" + tilt.toFixed(2) + "deg)";
      if (card.behind !== behind) {
        card.element.classList.toggle("photo-behind", behind);
        card.behind = behind;
      }
    });
  }

  function layoutPhotoOrbit() {
    var mobile = window.innerWidth <= 760;
    var centerX = window.innerWidth * (mobile ? 0.5 : 0.65);
    var centerY = window.innerHeight * (mobile ? 0.6 : 0.53);
    var maxHalfWidth = 0;
    var maxHalfHeight = 0;
    orbitCards.forEach(function (card) {
      if (card.element === activePhoto) return;
      maxHalfWidth = Math.max(maxHalfWidth, card.element.offsetWidth / 2);
      maxHalfHeight = Math.max(maxHalfHeight, card.element.offsetHeight / 2);
    });

    var radiusX = mobile
      ? clamp(window.innerWidth * 0.38, 128, 176)
      : clamp(window.innerWidth * 0.19, 192, 352);
    var radiusY = mobile
      ? clamp(window.innerHeight * 0.12, 72, 112)
      : clamp(window.innerHeight * 0.25, 160, 224);
    radiusX = Math.min(radiusX, centerX - maxHalfWidth - 12, window.innerWidth - centerX - maxHalfWidth - 12);

    if (mobile) {
      var heroBottom = document.querySelector(".hero-copy").getBoundingClientRect().bottom;
      var topRoom = centerY - heroBottom - maxHalfHeight - 12;
      var bottomRoom = window.innerHeight - centerY - maxHalfHeight - 20;
      radiusY = Math.max(0, Math.min(radiusY, topRoom, bottomRoom));
      if (radiusY === 0 && topRoom < 0) {
        centerY = clamp(centerY, heroBottom + maxHalfHeight + 12, window.innerHeight - maxHalfHeight - 20);
      }
    } else {
      radiusY = Math.min(radiusY, centerY - maxHalfHeight - 20, window.innerHeight - centerY - maxHalfHeight - 24);
    }

    orbitGeometry = {
      centerX: centerX,
      centerY: centerY,
      radiusX: Math.max(0, radiusX),
      radiusY: Math.max(0, radiusY)
    };
    photoOrbit.style.setProperty("--flower-x", centerX + "px");
    photoOrbit.style.setProperty("--flower-y", centerY + "px");
    photoOrbit.style.setProperty("--orbit-width", orbitGeometry.radiusX * 2 + "px");
    photoOrbit.style.setProperty("--orbit-height", orbitGeometry.radiusY * 2 + "px");
    photoOrbit.style.setProperty("--inner-orbit-width", orbitGeometry.radiusX * 1.72 + "px");
    photoOrbit.style.setProperty("--inner-orbit-height", orbitGeometry.radiusY * 1.72 + "px");
    renderPhotoOrbit();
  }

  function animatePhotoOrbit(now) {
    orbitFrame = 0;
    if (photoOrbitShouldPause()) {
      orbitLastFrame = 0;
      return;
    }
    if (!orbitLastFrame) orbitLastFrame = now;
    var delta = now - orbitLastFrame;
    orbitElapsed += Math.min(delta, 80);
    orbitLastFrame = now;
    renderPhotoOrbit();
    orbitFrame = requestAnimationFrame(animatePhotoOrbit);
  }

  function updatePhotoOrbitPlayback() {
    if (photoOrbitShouldPause()) {
      if (orbitFrame) cancelAnimationFrame(orbitFrame);
      orbitFrame = 0;
      orbitLastFrame = 0;
      return;
    }
    if (!orbitFrame) orbitFrame = requestAnimationFrame(animatePhotoOrbit);
  }

  function updateSound(muted) {
    if (!audioReady) {
      soundLabel.textContent = "play music";
      soundButton.setAttribute("aria-label", "Play music");
      soundButton.classList.remove("is-on");
      return;
    }
    soundLabel.textContent = muted ? "sound off" : "sound on";
    soundButton.setAttribute("aria-label", muted ? "Play music" : "Mute music");
    soundButton.classList.toggle("is-on", !muted);
  }

  function startSound() {
    var started = Sound.start();
    if (started && typeof started.then === "function") {
      started.then(function (ready) {
        if (ready) audioReady = true;
        updateSound(false);
      });
    } else {
      audioReady = true;
      updateSound(false);
    }
  }

  function retryAudioAfterGesture() {
    if (audioGestureRetried) return;
    audioGestureRetried = true;
    startSound();
  }

  function animateNoteIn() {
    noteDialog.showModal();
    updateLilyPaused();
    if (noteAnimation) noteAnimation.cancel();
    if (reducedMotion) return;
    noteAnimation = noteDialog.animate([
      { opacity: 0, transform: "translateY(14px) scale(.97)" },
      { opacity: 1, transform: "translateY(0) scale(1)" }
    ], { duration: 360, easing: "cubic-bezier(.2,.8,.2,1)" });
  }

  function closeNote() {
    if (!noteDialog.open) return;
    if (noteAnimation) noteAnimation.cancel();
    if (reducedMotion) {
      noteDialog.close();
      updateLilyPaused();
      return;
    }
    noteAnimation = noteDialog.animate([
      { opacity: 1, transform: "translateY(0) scale(1)" },
      { opacity: 0, transform: "translateY(10px) scale(.98)" }
    ], { duration: 200, easing: "ease-in" });
    noteAnimation.onfinish = function () {
      noteAnimation = null;
      noteDialog.close();
      updateLilyPaused();
    };
  }

  function restorePhoto(photo) {
    var origin = photoOrigin;
    if (origin.nextSibling && origin.nextSibling.parentNode === origin.parent) {
      origin.parent.insertBefore(photo, origin.nextSibling);
    } else {
      origin.parent.appendChild(photo);
    }
    photo.classList.remove("photo-expanded");
    photo.classList.remove("photo-flipped");
    photo.querySelector(".photo-back").setAttribute("aria-hidden", "true");
    flipPhotoButton.setAttribute("aria-pressed", "false");
    flipPhotoButton.innerHTML = 'Flip photo <span aria-hidden="true">↻</span>';
    if (origin.inlineStyle === null) photo.removeAttribute("style");
    else photo.setAttribute("style", origin.inlineStyle);
    photoDialog.close();
    updateLilyPaused();
    activePhoto = null;
    photoOrigin = null;
    photoTarget = null;
    photoAnimation = null;
    photo.focus();
  }

  function openPhoto(photo) {
    if (activePhoto) return;
    var image = photo.querySelector("img");
    var aspect = image.naturalWidth && image.naturalHeight
      ? image.naturalWidth / image.naturalHeight
      : Number(image.getAttribute("width")) / Number(image.getAttribute("height"));
    var rect = photo.getBoundingClientRect();
    photoOrigin = {
      parent: photo.parentNode,
      nextSibling: photo.nextSibling,
      rect: rect,
      inlineStyle: photo.getAttribute("style")
    };
    activePhoto = photo;
    photo.classList.remove("photo-flipped");
    photo.querySelector(".photo-back").setAttribute("aria-hidden", "true");
    flipPhotoButton.setAttribute("aria-pressed", "false");
    flipPhotoButton.innerHTML = 'Flip photo <span aria-hidden="true">↻</span>';
    photoDialog.showModal();
    updateLilyPaused();
    photoDialog.appendChild(photo);
    photo.classList.add("photo-expanded");

    var width = Math.min(innerWidth * .92, 900);
    var height = Math.min(innerHeight * .88, 900);
    if (width / height > aspect) width = height * aspect;
    else height = width / aspect;
    photo.style.position = "fixed";
    photo.style.zIndex = "2";
    photo.style.margin = "0";
    photo.style.right = "auto";
    photo.style.bottom = "auto";
    photo.style.left = "50%";
    photo.style.top = "50%";
    photo.style.width = width + "px";
    photo.style.height = height + "px";
    photo.style.transform = "translate(-50%, -50%)";
    photo.style.transformOrigin = "top left";
    photoTarget = photo.getBoundingClientRect();
    var dx = rect.left - photoTarget.left;
    var dy = rect.top - photoTarget.top;
    var sx = rect.width / photoTarget.width;
    var sy = rect.height / photoTarget.height;
    var originTransform = "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px)) scale(" + sx + ", " + sy + ")";

    photoAnimation = photo.animate([
      { transform: originTransform },
      { transform: "translate(-50%, -50%)" }
    ], { duration: motionDuration, easing: "cubic-bezier(.2,.8,.2,1)" });
    photoAnimation.onfinish = function () {
      if (activePhoto !== photo) return;
      photo.style.transform = "translate(-50%, -50%)";
      photoAnimation.cancel();
      photoAnimation = null;
    };
  }

  function closePhoto() {
    if (!activePhoto) return;
    var photo = activePhoto;
    if (photoAnimation) {
      photoAnimation.cancel();
      photoAnimation = null;
    }
    if (reducedMotion) {
      restorePhoto(photo);
      return;
    }
    photo.style.transform = "translate(-50%, -50%)";
    var origin = photoOrigin.rect;
    var dx = origin.left - photoTarget.left;
    var dy = origin.top - photoTarget.top;
    var sx = origin.width / photoTarget.width;
    var sy = origin.height / photoTarget.height;
    var originTransform = "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px)) scale(" + sx + ", " + sy + ")";
    photoAnimation = photo.animate([
      { transform: "translate(-50%, -50%)" },
      { transform: originTransform }
    ], { duration: reducedMotion ? 1 : 280, easing: "cubic-bezier(.4,0,.8,.2)" });
    photoAnimation.onfinish = function () {
      restorePhoto(photo);
    };
  }

  function fadeOutElements(elements, done) {
    if (reducedMotion) {
      done();
      return;
    }
    var animations = elements.map(function (element) {
      return element.animate([
        { opacity: 1, transform: "translateY(0)" },
        { opacity: 0, transform: "translateY(-8px)" }
      ], { duration: 220, easing: "ease-in", fill: "both" });
    });
    Promise.all(animations.map(function (animation) {
      return animation.finished;
    })).then(function () {
      animations.forEach(function (animation) {
        animation.cancel();
      });
      done();
    });
  }

  function fadeInElements(elements, done) {
    elements.forEach(function (element) {
      element.hidden = false;
    });
    if (reducedMotion) {
      done();
      return;
    }
    var animations = elements.map(function (element) {
      return element.animate([
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" }
      ], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
    });
    Promise.all(animations.map(function (animation) {
      return animation.finished;
    })).then(function () {
      animations.forEach(function (animation) {
        animation.cancel();
      });
      done();
    });
  }

  function typeCourtText(element, text, index, done) {
    if (reducedMotion) {
      element.textContent = text;
      done();
      return;
    }
    element.textContent = text.slice(0, index);
    if (index >= text.length) {
      done();
      return;
    }
    window.setTimeout(function () {
      typeCourtText(element, text, index + 1, done);
    }, 120);
  }

  function revealCourtQuestionWord(index) {
    var words = ["Pwede", "ba", "kitang", "ligawan,", "at", "mahalin", "habang", "buhay?"];
    if (index >= words.length) {
      var reply = courtReply.textContent;
      courtReply.textContent = "";
      fadeInElements([courtReply], function () {
        typeCourtText(courtReply, reply, 1, function () {
          fadeInElements([courtHomeButton], function () {
            courtTransitioning = false;
            courtHomeButton.focus();
          });
        });
      });
      return;
    }
    if (index === 4) {
      courtQuestionText.appendChild(document.createElement("br"));
    } else if (index > 0) {
      courtQuestionText.appendChild(document.createTextNode(" "));
    }
    var word = document.createElement("span");
    word.className = "court-word";
    word.textContent = words[index];
    courtQuestionText.appendChild(word);
    if (!reducedMotion) {
      var animation = word.animate([
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" }
      ], { duration: 360, easing: "cubic-bezier(.2,.8,.2,1)" });
      animation.onfinish = function () {
        animation.cancel();
      };
    }
    window.setTimeout(function () {
      revealCourtQuestionWord(index + 1);
    }, index === 3 ? 2000 : reducedMotion ? 180 : 1000);
  }

  Lily.mount(canvas, { reducedMotion: reducedMotion });
  placeLily();
  Lily.setBloom(0);
  Lily.setConstellation(0);
  beginSiteButton.addEventListener("click", openExperience);
  document.addEventListener("keydown", startShowFromKey, true);

  soundButton.addEventListener("click", function () {
    if (!audioReady) {
      startSound();
      return;
    }
    var muted = Sound.toggle();
    if (muted !== null) updateSound(muted);
  });

  document.getElementById("open-note").addEventListener("click", animateNoteIn);
  document.getElementById("close-note").addEventListener("click", closeNote);
  noteDialog.addEventListener("cancel", function (event) {
    event.preventDefault();
    closeNote();
  });
  noteDialog.addEventListener("click", function (event) {
    if (event.target === noteDialog) closeNote();
  });
  orbitCards.forEach(function (card) {
    var photo = card.element;
    photo.addEventListener("pointermove", function (event) {
      updatePhotoLighting(card, event);
    });
    photo.addEventListener("pointerleave", function () {
      resetPhotoLighting(card);
    });
    photo.addEventListener("click", function () {
      if (activePhoto === photo) closePhoto();
      else openPhoto(photo);
    });
  });
  flipPhotoButton.addEventListener("click", function () {
    if (!activePhoto) return;
    var flipped = activePhoto.classList.toggle("photo-flipped");
    activePhoto.querySelector(".photo-back").setAttribute("aria-hidden", String(!flipped));
    flipPhotoButton.setAttribute("aria-pressed", String(flipped));
    if (flipped && !hasFlippedPhoto) {
      hasFlippedPhoto = true;
      finishedReadingButton.hidden = false;
    }
    flipPhotoButton.innerHTML = flipped
      ? 'Show photo <span aria-hidden="true">↻</span>'
      : 'Flip photo <span aria-hidden="true">↻</span>';
  });
  finishedReadingButton.addEventListener("click", function () {
    if (courtStage !== "home" || courtTransitioning) return;
    courtStage = "confirming";
    courtTransitioning = true;
    fadeOutElements([headline, heroActions], function () {
      headline.hidden = true;
      heroActions.hidden = true;
      courtPrompt.hidden = false;
      fadeInElements([courtConfirmation], function () {
        courtStage = "confirm";
        courtTransitioning = false;
        courtYesButton.focus();
      });
    });
  });
  courtYesButton.addEventListener("click", function () {
    if (courtStage !== "confirm" || courtTransitioning) return;
    courtStage = "asking";
    courtTransitioning = true;
    fadeOutElements([courtConfirmation], function () {
      courtConfirmation.hidden = true;
      document.body.classList.add("court-reveal");
      Lily.setConstellation(0);
      Lily.setStarsVisible(false);
      Lily.setParticlesVisible(false);
      courtQuestionText.textContent = "";
      courtGreeting.textContent = "";
      courtReply.hidden = true;
      courtHomeButton.hidden = true;
      animateLilyToCourt(function () {
        fadeInElements([courtQuestion], function () {
          window.setTimeout(function () {
            typeCourtText(courtGreeting, "Faye,", 1, function () {
              window.setTimeout(function () {
                revealCourtQuestionWord(0);
              }, 2000);
            });
          }, 0);
        });
      });
    });
  });
  courtNoButton.addEventListener("click", function () {
    if (courtStage !== "confirm" || courtTransitioning) return;
    courtStage = "returning";
    courtTransitioning = true;
    fadeOutElements([courtConfirmation], function () {
      courtConfirmation.hidden = true;
      courtPrompt.hidden = true;
      fadeInElements([headline, heroActions], function () {
        courtStage = "home";
        courtTransitioning = false;
        finishedReadingButton.focus();
      });
    });
  });
  courtHomeButton.addEventListener("click", function () {
    if (courtStage !== "asking" || courtTransitioning) return;
    courtStage = "returning";
    courtTransitioning = true;
    fadeOutElements([courtQuestion], function () {
      courtQuestion.hidden = true;
      courtPrompt.hidden = true;
      document.body.classList.remove("court-reveal");
      Lily.setStarsVisible(true);
      Lily.setParticlesVisible(true);
      Lily.setConstellation(1);
      placeLily();
      fadeInElements([headline, heroActions], function () {
        courtStage = "home";
        courtTransitioning = false;
        finishedReadingButton.focus();
      });
    });
  });
  document.getElementById("close-photo").addEventListener("click", closePhoto);
  photoDialog.addEventListener("cancel", function (event) {
    event.preventDefault();
    closePhoto();
  });
  photoDialog.addEventListener("click", function (event) {
    if (event.target === photoDialog) closePhoto();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (photoDialog.open) {
      event.preventDefault();
      closePhoto();
    } else if (noteDialog.open) {
      event.preventDefault();
      closeNote();
    }
  });

  window.addEventListener("pointerdown", function (event) {
    if (!experienceStarted) return;
    if (event.button !== 0 || !Lily.isNear(event.clientX, event.clientY)) return;
    if (event.target.closest && event.target.closest("button, a, dialog")) return;
    dragging = true;
    dragPointer = event.pointerId;
    lastX = event.clientX;
    document.body.style.cursor = "grabbing";
    Lily.beginDrag();
    if (event.target.setPointerCapture) event.target.setPointerCapture(event.pointerId);
  });
  window.addEventListener("pointermove", function (event) {
    if (!experienceStarted) return;
    Lily.pointer(event.clientX, event.clientY);
    if (!dragging) {
      document.body.style.cursor = Lily.isNear(event.clientX, event.clientY) ? "grab" : "default";
      return;
    }
    if (event.pointerId !== dragPointer) return;
    var delta = event.clientX - lastX;
    lastX = event.clientX;
    Lily.drag(delta);
  }, { passive: true });

  function endDrag(event) {
    if (!dragging || (event && event.pointerId !== dragPointer)) return;
    dragging = false;
    dragPointer = -1;
    Lily.endDrag();
    document.body.style.cursor = event && Lily.isNear(event.clientX, event.clientY) ? "grab" : "default";
  }

  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  window.addEventListener("blur", function () {
    endDrag();
    document.body.style.cursor = "default";
  });
  window.addEventListener("resize", placeLily, { passive: true });
  document.addEventListener("visibilitychange", function () {
    pageHidden = document.hidden;
    updateLilyPaused();
    updateTimerPlayback();
  });
}());
