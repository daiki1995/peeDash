const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const urgencyFill = document.getElementById('urgencyFill');
const distanceText = document.getElementById('distance');
const holdBtn = document.getElementById('holdBtn');
const jumpBtn = document.getElementById('jumpBtn');

let gameState = 'title';
let player, urgency, obstacles, gimmicks, scrollOffset, goalDistance, goal;
let isHolding = false;
let isJumping = false;

function resizeCanvas() {
    const container = document.getElementById('gameContainer');
    const maxWidth = Math.min(800, window.innerWidth - 20);
    const maxHeight = Math.min(400, window.innerHeight * 0.7);
    const ratio = 800 / 400;
    
    if (maxWidth / maxHeight > ratio) {
        canvas.style.height = maxHeight + 'px';
        canvas.style.width = (maxHeight * ratio) + 'px';
    } else {
        canvas.style.width = maxWidth + 'px';
        canvas.style.height = (maxWidth / ratio) + 'px';
    }
}

function init() {
    player = {
        x: 100,
        y: 300,
        w: 30,
        h: 40,
        vy: 0,
        speed: 3,
        gravity: 0.8,
        jumpPower: -15,
        onGround: true,
        canDoubleJump: false
    };
    
    urgency = 25;
    scrollOffset = 0;
    goalDistance = 2000;
    obstacles = [];
    gimmicks = [];
    
    // ゴールオブジェクトを作成
    goal = {
        x: goalDistance,
        y: 250,
        w: 60,
        h: 90
    };
    
    generateLevel();
    resizeCanvas();
}

function generateLevel() {
    let x = 400;
    
    while (x < goalDistance + 200) {
        const distanceRatio = x / goalDistance;
        const difficulty = Math.min(1, distanceRatio + 0.3);
        
        // 障害物の出現確率を上げ、より多くの障害物を配置
        if (Math.random() > (0.2 - difficulty * 0.1)) { // 0.2 -> 0.1 に減少（より多く出現）
            const obstacleType = Math.random();
            
            if (obstacleType < 0.3) {
                // 通常の箱
                obstacles.push({
                    x: x,
                    y: 340,
                    w: 40,
                    h: 40,
                    type: 'box'
                });
            } else if (obstacleType < 0.5) {
                // 高い壁
                obstacles.push({
                    x: x,
                    y: 280,
                    w: 30,
                    h: 100,
                    type: 'wall'
                });
            } else if (obstacleType < 0.7) {
                // 穴（落とし穴）
                obstacles.push({
                    x: x,
                    y: 340,
                    w: 60,
                    h: 40,
                    type: 'pit'
                });
            } else if (obstacleType < 0.85) {
                // 動く障害物
                obstacles.push({
                    x: x,
                    y: 320,
                    w: 35,
                    h: 35,
                    type: 'moving',
                    moveSpeed: 1 + difficulty,
                    moveRange: 80,
                    startY: 320,
                    direction: 1
                });
            } else {
                // スパイク（とげ）
                obstacles.push({
                    x: x,
                    y: 325,
                    w: 50,
                    h: 15,
                    type: 'spike'
                });
            }
        }
        
        // ギミックの出現確率も上げる
        if (Math.random() > (0.6 - difficulty * 0.2)) {
            gimmicks.push({
                x: x + 20,
                y: 300,
                w: 30,
                h: 30,
                type: Math.random() > 0.5 ? 'water' : 'shake',
                urgencyIncrease: 8 + Math.floor(difficulty * 5)
            });
        }
        
        // 間隔を狭めて密度を上げる
        x += Math.random() * (120 - difficulty * 40) + (60 + difficulty * 20);
    }
}

function startGame() {
    document.getElementById('titleScreen').classList.add('hidden');
    gameState = 'playing';
    init();
    gameLoop();
}

function restartGame() {
    document.getElementById('gameOverScreen').classList.add('hidden');
    document.getElementById('clearScreen').classList.add('hidden');
    startGame();
}

function update() {
    if (gameState !== 'playing') return;
    
    const moveSpeed = isHolding ? player.speed * 0.5 : player.speed;
    scrollOffset += moveSpeed;
    
    urgency += isHolding ? 0.03 : 0.08;
    
    player.vy += player.gravity;
    player.y += player.vy;
    
    if (player.y >= 300) {
        player.y = 300;
        player.vy = 0;
        player.onGround = true;
        player.canDoubleJump = true;
    } else {
        player.onGround = false;
    }
    
    obstacles.forEach(obs => {
        // 動く障害物の更新
        if (obs.type === 'moving') {
            obs.y += obs.moveSpeed * obs.direction;
            if (obs.y <= obs.startY - obs.moveRange || obs.y >= obs.startY + obs.moveRange) {
                obs.direction *= -1;
            }
        }
        
        const obsScreen = {x: obs.x - scrollOffset, y: obs.y, w: obs.w, h: obs.h};
        
        if (checkCollision(player, obsScreen)) {
            if (obs.type === 'pit') {
                // 穴に落ちた場合は即ゲームオーバー
                gameState = 'gameover';
                document.getElementById('gameOverScreen').classList.remove('hidden');
                return;
            } else if (obs.type === 'spike') {
                // スパイクに触れた場合
                urgency += 10;
                scrollOffset -= moveSpeed * 2;
            } else if (obs.type === 'wall' || obs.type === 'moving') {
                // 壁や動く障害物の場合、上に乗れるかチェック
                if (player.vy > 0 && player.y + player.h - 15 <= obs.y) {
                    player.y = obs.y - player.h;
                    player.vy = 0;
                    player.onGround = true;
                    player.canDoubleJump = true;
                } else {
                    scrollOffset -= moveSpeed * 2;
                    urgency += 3;
                }
            } else {
                // 通常の箱の場合
                if (player.vy > 0 && player.y + player.h - 10 <= obs.y) {
                    player.y = obs.y - player.h;
                    player.vy = 0;
                    player.onGround = true;
                    player.canDoubleJump = true;
                } else {
                    scrollOffset -= moveSpeed * 2;
                    urgency += 2;
                }
            }
        }
    });
    
    gimmicks.forEach(gim => {
        const gimScreen = {x: gim.x - scrollOffset, y: gim.y, w: gim.w, h: gim.h};
        if (checkCollision(player, gimScreen) && !gim.triggered) {
            urgency += gim.urgencyIncrease;
            gim.triggered = true;
        }
    });
    
    if (urgency >= 100) {
        gameState = 'gameover';
        document.getElementById('gameOverScreen').classList.remove('hidden');
    }
    
    if (scrollOffset >= goalDistance) {
        gameState = 'clear';
        document.getElementById('clearScreen').classList.remove('hidden');
    }
    
    urgency = Math.max(0, Math.min(100, urgency));
    urgencyFill.style.width = urgency + '%';
    urgencyFill.textContent = Math.floor(urgency) + '%';
    distanceText.textContent = 'ゴールまで: ' + Math.max(0, Math.floor(goalDistance - scrollOffset)) + 'm';
}

function checkCollision(a, b) {
    return a.x < b.x + b.w &&
           a.x + a.w > b.x &&
           a.y < b.y + b.h &&
           a.y + a.h > b.y;
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    ctx.fillStyle = '#8B7355';
    ctx.fillRect(0, 340, canvas.width, 60);
    
    ctx.fillStyle = '#90EE90';
    for (let i = 0; i < canvas.width; i += 50) {
        const x = (i - (scrollOffset % 50));
        ctx.fillRect(x, 337, 40, 3);
    }
    
    obstacles.forEach(obs => {
        const screenX = obs.x - scrollOffset;
        if (screenX > -50 && screenX < canvas.width + 50) {
            switch (obs.type) {
                case 'box':
                    ctx.fillStyle = '#8B4513';
                    ctx.fillRect(screenX, obs.y, obs.w, obs.h);
                    ctx.strokeStyle = '#654321';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(screenX, obs.y, obs.w, obs.h);
                    break;
                    
                case 'wall':
                    ctx.fillStyle = '#696969';
                    ctx.fillRect(screenX, obs.y, obs.w, obs.h);
                    ctx.strokeStyle = '#2F4F4F';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(screenX, obs.y, obs.w, obs.h);
                    // レンガの線を描画
                    for (let i = 0; i < obs.h; i += 20) {
                        ctx.strokeStyle = '#2F4F4F';
                        ctx.beginPath();
                        ctx.moveTo(screenX, obs.y + i);
                        ctx.lineTo(screenX + obs.w, obs.y + i);
                        ctx.stroke();
                    }
                    break;
                    
                case 'pit':
                    ctx.fillStyle = '#2F2F2F';
                    ctx.fillRect(screenX, obs.y, obs.w, obs.h);
                    ctx.fillStyle = '#000';
                    ctx.fillRect(screenX + 5, obs.y + 5, obs.w - 10, obs.h - 10);
                    break;
                    
                case 'moving':
                    ctx.fillStyle = '#FF4500';
                    ctx.fillRect(screenX, obs.y, obs.w, obs.h);
                    ctx.strokeStyle = '#FF6347';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(screenX, obs.y, obs.w, obs.h);
                    // 動きを示すマーク
                    ctx.fillStyle = '#FFD700';
                    ctx.font = '16px Arial';
                    ctx.textAlign = 'center';
                    ctx.fillText('⚡', screenX + obs.w/2, obs.y + obs.h/2 + 5);
                    break;
                    
                case 'spike':
                    ctx.fillStyle = '#C0C0C0';
                    ctx.fillRect(screenX, obs.y, obs.w, obs.h);
                    // スパイクの形を描画
                    ctx.fillStyle = '#FF0000';
                    for (let i = 0; i < obs.w; i += 10) {
                        ctx.beginPath();
                        ctx.moveTo(screenX + i, obs.y + obs.h);
                        ctx.lineTo(screenX + i + 5, obs.y);
                        ctx.lineTo(screenX + i + 10, obs.y + obs.h);
                        ctx.closePath();
                        ctx.fill();
                    }
                    break;
            }
        }
    });
    
    gimmicks.forEach(gim => {
        const screenX = gim.x - scrollOffset;
        if (screenX > -50 && screenX < canvas.width + 50 && !gim.triggered) {
            if (gim.type === 'water') {
                ctx.fillStyle = '#4DA6FF';
                ctx.beginPath();
                ctx.arc(screenX + 15, gim.y + 15, 15, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = 'white';
                ctx.font = '20px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('💧', screenX + 15, gim.y + 22);
            } else {
                ctx.fillStyle = '#FFD700';
                ctx.beginPath();
                ctx.moveTo(screenX + 15, gim.y);
                ctx.lineTo(screenX + 25, gim.y + 30);
                ctx.lineTo(screenX + 5, gim.y + 30);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = 'black';
                ctx.font = '16px Arial';
                ctx.textAlign = 'center';
                ctx.fillText('!', screenX + 15, gim.y + 22);
            }
        }
    });
    
    // ゴール（トイレ）を常時表示
    const goalX = goal.x - scrollOffset;
    if (goalX > -100 && goalX < canvas.width + 100) {
        // トイレの建物
        ctx.fillStyle = '#fff';
        ctx.fillRect(goalX, goal.y, goal.w, goal.h);
        ctx.strokeStyle = '#ccc';
        ctx.lineWidth = 2;
        ctx.strokeRect(goalX, goal.y, goal.w, goal.h);
        
        // ドア
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(goalX + 10, goal.y + 10, 40, 70);
        
        // ドアノブ
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.arc(goalX + 45, goal.y + 45, 3, 0, Math.PI * 2);
        ctx.fill();
        
        // トイレマーク
        ctx.font = '24px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000';
        ctx.fillText('🚽', goalX + 30, goal.y + 30);
        
        // 「GOAL」テキスト
        ctx.font = '12px Arial';
        ctx.fillStyle = '#FF0000';
        ctx.fillText('GOAL', goalX + 30, goal.y - 10);
    }
    
    ctx.fillStyle = isHolding ? '#FF6B6B' : '#4ECDC4';
    ctx.fillRect(player.x, player.y, player.w, player.h);
    ctx.fillStyle = '#333';
    ctx.fillRect(player.x + 5, player.y + 5, 8, 8);
    ctx.fillRect(player.x + 17, player.y + 5, 8, 8);
    ctx.fillRect(player.x + 10, player.y + 20, 10, 5);
}

function gameLoop() {
    update();
    draw();
    if (gameState === 'playing') {
        requestAnimationFrame(gameLoop);
    }
}

holdBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    isHolding = true;
    setTimeout(() => { isHolding = false; }, 100);
});
holdBtn.addEventListener('click', (e) => {
    e.preventDefault();
    isHolding = true;
    setTimeout(() => { isHolding = false; }, 100);
});

jumpBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    jump();
});
jumpBtn.addEventListener('click', jump);

function jump() {
    if (player.onGround) {
        player.vy = player.jumpPower;
        player.onGround = false;
        player.canDoubleJump = true;
    } else if (player.canDoubleJump) {
        player.vy = player.jumpPower;
        player.canDoubleJump = false;
    }
}

document.addEventListener('keydown', (e) => {
    if (e.key === 's' || e.key === 'S') {
        // Sキーで我慢（連打制）
        if (!e.repeat) { // キーリピートを無視して連打のみ有効
            isHolding = true;
            setTimeout(() => { isHolding = false; }, 100); // 100ms後に自動的にfalseに
        }
    }
    if (e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        jump();
    }
});

document.addEventListener('keyup', (e) => {
    // Sキーは連打制なのでkeyupでの処理は不要
});

window.addEventListener('resize', resizeCanvas);
resizeCanvas();