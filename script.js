// 全局变量
let allAchievements = [
    { id: "first_day_done", name: "学习第一天", icon: "🌟", desc: "完成第一天的学习任务" },
    { id: "master_10_words", name: "记忆小能手", icon: "🏅", desc: "掌握10个单词" },
    { id: "master_50_words", name: "单词小达人", icon: "🥇", desc: "掌握50个单词" },
    { id: "master_100_words", name: "词汇小专家", icon: "🏆", desc: "掌握100个单词" },
    { id: "7_day_streak", name: "学习小标兵", icon: "🔥", desc: "连续学习7天" },
    { id: "daily_streak", name: "今日之星", icon: "⭐", desc: "完成今日所有任务" },
    { id: "perfect_score", name: "满分学霸", icon: "💯", desc: "测试获得满分" }
];

// 应用状态管理
const appState = {
    // 初始状态
    userData: {
        userId: "",
        wordProgress: {},
        learningCalendar: {},
        achievements: [],
        examRecords: [],
        points: 0,
        streakDays: 0,
        lastLearningDate: null
    },
    settings: {
        dailyNewWords: 10,
        selectedLevels: [1, 2, 3],
        soundEnabled: true,
        animationEnabled: true
    },
    examState: {
        questions: [],
        currentQuestion: 0,
        answers: [],
        startTime: null,
        timerInterval: null
    },
    currentView: "dashboard",
    currentLearningMode: "new",
    currentWords: [],
    currentWordIndex: 0,
    masteryChart: null,

    // 初始化函数
    init() {
        // 先重置DOM状态，确保模态框正确显示
        document.getElementById("onboarding-modal").style.display = "none";
        
        // 加载用户数据
        this.loadUserData();
        this.initializeWordProgress();
        
        // 初始化图表（延迟执行，确保DOM加载）
        setTimeout(() => {
            this.initChart();
        }, 0);
        
        // 检查是否首次使用
        const firstUseCompleted = localStorage.getItem("firstUseCompleted");
        if (!firstUseCompleted) {
            // 确保DOM完全加载后再显示模态框
            setTimeout(() => {
                const modal = document.getElementById("onboarding-modal");
                modal.style.display = "flex";
                // 初始化每日学习数量选择按钮
                this.initDailyCountButtons();
            }, 100);
        } else {
            this.switchView("dashboard");
        }
        
        // 绑定全局事件（非模态框内的事件）
        this.bindGlobalEvents();
        
        // 更新仪表盘
        this.updateDashboard();
    },

    // 初始化每日学习数量选择按钮（单独抽离，解决点击问题）
    initDailyCountButtons() {
        let selectedDailyCount = 10;
        const dailyBtns = document.querySelectorAll(".daily-btn");
        
        // 强制重置按钮样式和状态
        dailyBtns.forEach(btn => {
            // 确保按钮可点击
            btn.style.pointerEvents = "auto";
            btn.style.cursor = "pointer";
            btn.classList.remove("selected");
        });
        
        // 默认选中10个/天
        const defaultBtn = Array.from(dailyBtns).find(btn => btn.getAttribute("data-count") === "10");
        if (defaultBtn) {
            defaultBtn.classList.add("selected");
        }
        
        // 绑定点击事件（逐个绑定，确保每个按钮都生效）
        dailyBtns.forEach(btn => {
            // 移除原有事件，避免重复绑定
            btn.onclick = null;
            
            // 重新绑定点击事件
            btn.onclick = (e) => {
                // 阻止事件冒泡到父级
                e.stopImmediatePropagation();
                e.preventDefault();
                
                // 清除所有选中状态
                dailyBtns.forEach(b => b.classList.remove("selected"));
                // 选中当前按钮
                btn.classList.add("selected");
                // 更新选中数量
                selectedDailyCount = parseInt(btn.getAttribute("data-count"));
                console.log("选中：", selectedDailyCount, "个/天"); // 调试用
            };
            
            // 支持键盘操作（回车/空格选中）
            btn.onkeydown = (e) => {
                if (e.code === "Enter" || e.code === "Space") {
                    e.preventDefault();
                    btn.click();
                }
            };
        });
        
        // 绑定确认按钮事件
        const confirmBtn = document.getElementById("confirm-daily");
        confirmBtn.onclick = (e) => {
            e.stopImmediatePropagation();
            this.settings.dailyNewWords = selectedDailyCount;
            this.saveUserData();
            localStorage.setItem("firstUseCompleted", "true");
            
            // 隐藏模态框
            document.getElementById("onboarding-modal").style.display = "none";
            
            // 更新仪表盘 + 解锁成就
            this.updateDashboard();
            this.unlockAchievement("first_day_done");
            
            // 切换到首页
            this.switchView("dashboard");
            alert(`✅ 已设置每日学习${selectedDailyCount}个新单词，开始学习吧！`);
        };
    },

    // 初始化掌握度图表
    initChart() {
        const ctx = document.getElementById("mastery-chart");
        if (ctx && typeof Chart !== 'undefined') {
            this.masteryChart = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['未学习', '学习中', '已掌握'],
                    datasets: [{
                        data: [0, 0, 0],
                        backgroundColor: ['#e53e3e', '#ed8936', '#38a169']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }
    },

    // 初始化单词进度
    initializeWordProgress() {
        // 为所有单词初始化学习进度
        words.forEach(word => {
            if (!this.userData.wordProgress[word.id]) {
                this.userData.wordProgress[word.id] = {
                    proficiency: 0, // 0-5: 未学习到已掌握
                    lastReviewed: null,
                    nextReview: null,
                    reviewHistory: []
                };
            }
        });
    },

    // 获取今日新学单词
    getTodayNewWords() {
        const today = new Date().toISOString().split('T')[0];
        
        // 筛选未学习的单词，按级别过滤
        const newWords = words
            .filter(word => this.settings.selectedLevels.includes(word.level))
            .filter(word => {
                const progress = this.userData.wordProgress[word.id];
                return progress.proficiency === 0;
            })
            .slice(0, this.settings.dailyNewWords);
        
        return newWords;
    },

    // 获取今日复习单词
    getTodayReviewWords() {
        const today = new Date();
        
        // 筛选需要复习的单词
        const reviewWords = words
            .filter(word => this.settings.selectedLevels.includes(word.level))
            .filter(word => {
                const progress = this.userData.wordProgress[word.id];
                // 已学习但未掌握，且到了复习时间
                return progress.proficiency > 0 && 
                       progress.proficiency < 5 &&
                       progress.nextReview && 
                       new Date(progress.nextReview) <= today;
            });
        
        return reviewWords;
    },

    // 更新单词状态
    updateWordStatus(wordId, result) {
        const progress = this.userData.wordProgress[wordId];
        const now = new Date();
        
        // 记录复习历史
        progress.reviewHistory.push({
            date: now.toISOString(),
            result: result === "know" ? "pass" : "fail"
        });
        
        // 更新熟练度
        if (result === "know") {
            // 认识：提高熟练度
            progress.proficiency = Math.min(progress.proficiency + 1, 5);
            
            // 根据艾宾浩斯曲线设置下次复习时间
            const intervals = [1, 6, 24, 72, 168]; // 小时间隔
            const nextReview = new Date(now);
            nextReview.setHours(now.getHours() + intervals[Math.min(progress.proficiency, 4)]);
            progress.nextReview = nextReview.toISOString();
        } else {
            // 不认识：降低熟练度
            progress.proficiency = Math.max(progress.proficiency - 1, 1);
            
            // 1小时后重新复习
            const nextReview = new Date(now);
            nextReview.setHours(now.getHours() + 1);
            progress.nextReview = nextReview.toISOString();
        }
        
        progress.lastReviewed = now.toISOString();
        
        // 增加积分
        this.userData.points += result === "know" ? 10 : 5;
        
        // 检查成就解锁
        this.checkAchievements();
        
        // 保存数据
        this.saveUserData();
    },

    // 检查成就解锁
    checkAchievements() {
        // 统计已掌握单词数量
        const masteredCount = Object.values(this.userData.wordProgress).filter(p => p.proficiency === 5).length;
        
        // 检查单词掌握成就
        if (masteredCount >= 10 && !this.userData.achievements.includes("master_10_words")) {
            this.unlockAchievement("master_10_words");
        }
        if (masteredCount >= 50 && !this.userData.achievements.includes("master_50_words")) {
            this.unlockAchievement("master_50_words");
        }
        if (masteredCount >= 100 && !this.userData.achievements.includes("master_100_words")) {
            this.unlockAchievement("master_100_words");
        }
        
        // 检查连续学习成就
        if (this.userData.streakDays >= 7 && !this.userData.achievements.includes("7_day_streak")) {
            this.unlockAchievement("7_day_streak");
        }
        
        // 检查今日完成成就
        const todayNew = this.getTodayNewWords();
        const todayReview = this.getTodayReviewWords();
        if (todayNew.length === 0 && todayReview.length === 0 && !this.userData.achievements.includes("daily_streak")) {
            this.unlockAchievement("daily_streak");
        }
    },

    // 解锁成就
    unlockAchievement(achievementId) {
        if (!this.userData.achievements.includes(achievementId)) {
            this.userData.achievements.push(achievementId);
            
            // 显示成就弹窗
            const achievement = allAchievements.find(a => a.id === achievementId);
            if (achievement) {
                document.getElementById("achievement-modal-icon").textContent = achievement.icon;
                document.getElementById("achievement-modal-title").textContent = `解锁成就：${achievement.name}`;
                document.getElementById("achievement-modal-desc").textContent = achievement.desc;
                document.getElementById("achievement-modal").classList.remove("hidden");
            }
            
            this.saveUserData();
        }
    },

    // 生成考试题目
    generateExamQuestions(type, level, count) {
        // 筛选对应级别的单词
        const levelWords = words.filter(word => word.level === parseInt(level));
        const questions = [];
        
        // 如果单词数量不足，调整题目数量
        const actualCount = Math.min(count, levelWords.length);
        
        // 随机选择单词
        const shuffledWords = [...levelWords].sort(() => 0.5 - Math.random()).slice(0, actualCount);
        
        shuffledWords.forEach(word => {
            let question = {};
            
            if (type === "english-to-chinese") {
                // 看英文选中文
                question = {
                    type: "english-to-chinese",
                    question: `${word.word} (${word.partOfSpeech})`,
                    options: [
                        word.meaning,
                        // 生成3个干扰项
                        ...[...levelWords].sort(() => 0.5 - Math.random()).slice(0, 3).map(w => w.meaning)
                    ].sort(() => 0.5 - Math.random()), // 打乱选项
                    correctAnswer: word.meaning,
                    wordId: word.id
                };
            } else if (type === "chinese-to-english") {
                // 看中文选英文
                question = {
                    type: "chinese-to-english",
                    question: word.meaning,
                    options: [
                        word.word,
                        // 生成3个干扰项
                        ...[...levelWords].sort(() => 0.5 - Math.random()).slice(0, 3).map(w => w.word)
                    ].sort(() => 0.5 - Math.random()),
                    correctAnswer: word.word,
                    wordId: word.id
                };
            } else if (type === "spelling") {
                // 拼写题
                question = {
                    type: "spelling",
                    question: `请拼写：${word.meaning} (${word.partOfSpeech})`,
                    correctAnswer: word.word,
                    wordId: word.id
                };
            }
            
            questions.push(question);
        });
        
        return questions;
    },

    // 保存用户数据
    saveUserData() {
        localStorage.setItem("cambridgeEnglishUserData", JSON.stringify(this.userData));
        localStorage.setItem("cambridgeEnglishSettings", JSON.stringify(this.settings));
    },

    // 加载用户数据
    loadUserData() {
        try {
            const savedUserData = localStorage.getItem("cambridgeEnglishUserData");
            const savedSettings = localStorage.getItem("cambridgeEnglishSettings");
            
            if (savedUserData) {
                this.userData = JSON.parse(savedUserData);
            }
            if (savedSettings) {
                this.settings = JSON.parse(savedSettings);
            }
        } catch (e) {
            console.error("加载数据失败", e);
            // 使用默认数据
            this.resetUserData();
        }
    },

    // 重置用户数据
    resetUserData() {
        this.userData = {
            userId: generateUUID(),
            wordProgress: {},
            learningCalendar: {},
            achievements: [],
            examRecords: [],
            points: 0,
            streakDays: 0,
            lastLearningDate: null
        };
        
        this.settings = {
            dailyNewWords: 10,
            selectedLevels: [1, 2, 3],
            soundEnabled: true,
            animationEnabled: true
        };
        
        this.initializeWordProgress();
    },

    // 更新仪表盘数据
    updateDashboard() {
        // 计算今日学习统计
        const todayNewWords = this.getTodayNewWords();
        const todayReviewWords = this.getTodayReviewWords();
        
        document.getElementById("today-new-words").textContent = todayNewWords.length;
        document.getElementById("today-review-words").textContent = todayReviewWords.length;
        document.getElementById("streak-days").textContent = this.userData.streakDays;
        document.getElementById("total-points").textContent = this.userData.points;
        
        // 计算复习成功率
        let totalReviews = 0;
        let successfulReviews = 0;
        
        Object.values(this.userData.wordProgress).forEach(progress => {
            if (progress.reviewHistory && progress.reviewHistory.length > 0) {
                progress.reviewHistory.forEach(review => {
                    totalReviews++;
                    if (review.result === "pass") {
                        successfulReviews++;
                    }
                });
            }
        });
        
        const successRate = totalReviews > 0 ? Math.round((successfulReviews / totalReviews) * 100) : 0;
        document.getElementById("total-reviews").textContent = totalReviews;
        document.getElementById("review-success-rate").textContent = successRate;
        
        // 计算测试平均分
        const examScores = this.userData.examRecords.map(record => record.score);
        const avgScore = examScores.length > 0 ? 
            Math.round(examScores.reduce((sum, score) => sum + score, 0) / examScores.length) : 0;
        document.getElementById("avg-exam-score").textContent = avgScore;
        
        // 更新成就展示
        const achievementsContainer = document.getElementById("achievements-container");
        achievementsContainer.innerHTML = "";
        
        allAchievements.forEach(achievement => {
            const isUnlocked = this.userData.achievements.includes(achievement.id);
            
            const achievementEl = document.createElement("div");
            achievementEl.className = `achievement-item ${isUnlocked ? "" : "achievement-locked"}`;
            achievementEl.innerHTML = `
                <div class="achievement-icon">${achievement.icon}</div>
                <div class="achievement-info">
                    <div class="achievement-name">${achievement.name}</div>
                    <div class="achievement-desc">${achievement.desc}</div>
                </div>
            `;
            
            achievementsContainer.appendChild(achievementEl);
        });
        
        // 计算单词掌握统计
        const stats = {
            unlearned: 0,
            learning: 0,
            mastered: 0
        };
        
        Object.values(this.userData.wordProgress).forEach(progress => {
            if (progress.proficiency === 0) {
                stats.unlearned++;
            } else if (progress.proficiency === 5) {
                stats.mastered++;
            } else {
                stats.learning++;
            }
        });
        
        // 更新图表数据
        if (this.masteryChart) {
            this.masteryChart.data.datasets[0].data = [stats.unlearned, stats.learning, stats.mastered];
            this.masteryChart.update();
        }
    },
    
    // 开始学习
    startLearning() {
        // 先学新单词，再复习
        const newWords = this.getTodayNewWords();
        const reviewWords = this.getTodayReviewWords();
        
        if (newWords.length > 0) {
            this.currentLearningMode = "new";
            this.currentWords = newWords;
        } else if (reviewWords.length > 0) {
            this.currentLearningMode = "review";
            this.currentWords = reviewWords;
        } else {
            alert("今日学习任务已完成！🎉");
            return;
        }
        
        this.currentWordIndex = 0;
        
        // 切换到学习视图
        this.switchView("learn");
        
        // 更新学习标题
        document.getElementById("learning-type").textContent = 
            this.currentLearningMode === "new" ? "学习新单词" : "复习单词";
        
        // 显示第一个单词
        this.showCurrentWord();
    },
    
    // 显示当前单词
    showCurrentWord() {
        if (this.currentWordIndex >= this.currentWords.length) {
            // 切换到复习模式或完成学习
            if (this.currentLearningMode === "new" && this.getTodayReviewWords().length > 0) {
                this.currentLearningMode = "review";
                this.currentWords = this.getTodayReviewWords();
                this.currentWordIndex = 0;
                
                document.getElementById("learning-type").textContent = "复习单词";
                this.showCurrentWord();
            } else {
                // 完成所有学习
                // 更新学习日历和连续学习天数
                const today = new Date().toISOString().split('T')[0];
                this.userData.learningCalendar[today] = true;
                
                // 计算连续学习天数
                if (this.userData.lastLearningDate) {
                    const lastDate = new Date(this.userData.lastLearningDate);
                    const currentDate = new Date();
                    const diffDays = Math.floor((currentDate - lastDate) / (1000 * 60 * 60 * 24));
                    
                    if (diffDays === 1) {
                        this.userData.streakDays++;
                    } else if (diffDays > 1) {
                        this.userData.streakDays = 1;
                    }
                } else {
                    this.userData.streakDays = 1;
                }
                
                this.userData.lastLearningDate = new Date().toISOString();
                this.saveUserData();
                
                alert("恭喜完成今日学习任务！🎉");
                this.switchView("dashboard");
                this.updateDashboard();
                return;
            }
            return;
        }
        
        const currentWord = this.currentWords[this.currentWordIndex];
        
        // 更新进度显示
        document.getElementById("word-progress").textContent = 
            `${this.currentWordIndex + 1}/${this.currentWords.length}`;
        
        // 更新单词状态
        const progress = this.userData.wordProgress[currentWord.id];
        const statusTexts = ["未学习", "生疏", "一般", "熟悉", "熟练", "已掌握"];
        const proficiency = Math.min(progress.proficiency, 5);
        document.getElementById("word-status").textContent = statusTexts[proficiency];
        
        // 更新卡片内容
        document.getElementById("card-word").textContent = currentWord.word;
        document.getElementById("card-pos").textContent = currentWord.partOfSpeech;
        document.getElementById("card-meaning").textContent = currentWord.meaning;
        
        // 设置例句和音标（如有）
        document.getElementById("card-example").textContent = 
            currentWord.example || "[例句待补充]";
        document.getElementById("card-pronunciation").textContent = 
            currentWord.pronunciation || "[音标待补充]";
        
        // 重置卡片翻转状态
        const card = document.getElementById("word-card");
        card.classList.remove("flipped");
        
        // 更新积分显示
        document.getElementById("user-points").textContent = this.userData.points;
    },
    
    // 切换视图
    switchView(viewId) {
        // 隐藏所有视图
        document.querySelectorAll(".view").forEach(view => {
            view.classList.remove("active");
        });
        
        // 激活目标视图
        document.getElementById(`${viewId}-view`).classList.add("active");
        
        // 更新导航按钮状态
        document.querySelectorAll(".nav-btn").forEach(btn => {
            btn.classList.remove("active");
        });
        document.querySelector(`.nav-btn[data-view="${viewId}"]`).classList.add("active");
        
        this.currentView = viewId;
    },
    
    // 绑定全局事件（非模态框内的事件）
    bindGlobalEvents() {
        // 导航按钮
        document.querySelectorAll(".nav-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const view = btn.getAttribute("data-view");
                this.switchView(view);
            });
        });
        
        // 开始学习按钮
        document.getElementById("start-learning").addEventListener("click", () => {
            this.startLearning();
        });
        
        // 单词卡片翻转
        document.getElementById("word-card").addEventListener("click", () => {
            this.flipCard();
        });
        
        // 键盘翻转卡片（空格键）
        document.addEventListener("keydown", (e) => {
            if (this.currentView === "learn" && e.code === "Space") {
                e.preventDefault();
                this.flipCard();
            }
        });
        
        // 认识/不认识/跳过按钮
        document.getElementById("btn-know").addEventListener("click", () => {
            const currentWord = this.currentWords[this.currentWordIndex];
            this.updateWordStatus(currentWord.id, "know");
            this.currentWordIndex++;
            this.showCurrentWord();
        });
        
        document.getElementById("btn-dont-know").addEventListener("click", () => {
            const currentWord = this.currentWords[this.currentWordIndex];
            this.updateWordStatus(currentWord.id, "dontKnow");
            if (Math.random() > 0.7) {
                this.currentWordIndex++;
            }
            this.showCurrentWord();
        });
        
        document.getElementById("btn-skip-learning").addEventListener("click", () => {
            this.currentWordIndex++;
            this.showCurrentWord();
        });
        
        // 考试相关按钮
        document.getElementById("start-exam").addEventListener("click", () => {
            const type = document.getElementById("exam-type").value;
            const level = document.getElementById("exam-level").value;
            const count = parseInt(document.getElementById("exam-count").value);
            
            this.examState.questions = this.generateExamQuestions(type, level, count);
            this.examState.currentQuestion = 0;
            this.examState.answers = Array(count).fill(null);
            this.examState.startTime = new Date();
            
            document.getElementById("exam-container").classList.remove("hidden");
            document.getElementById("exam-result").classList.add("hidden");
            this.startExamTimer();
            this.showCurrentExamQuestion();
        });
        
        document.getElementById("prev-question").addEventListener("click", () => {
            if (this.examState.currentQuestion > 0) {
                this.examState.currentQuestion--;
                this.showCurrentExamQuestion();
            }
        });
        
        document.getElementById("next-question").addEventListener("click", () => {
            if (this.examState.currentQuestion < this.examState.questions.length - 1) {
                this.examState.currentQuestion++;
                this.showCurrentExamQuestion();
            }
        });
        
        document.getElementById("submit-exam").addEventListener("click", () => {
            this.submitExam();
        });
        
        document.getElementById("new-exam").addEventListener("click", () => {
            document.getElementById("exam-result").classList.add("hidden");
            document.getElementById("exam-container").classList.remove("hidden");
            
            if (this.examState.timerInterval) {
                clearInterval(this.examState.timerInterval);
            }
            
            this.examState = {
                questions: [],
                currentQuestion: 0,
                answers: [],
                startTime: null,
                timerInterval: null
            };
        });
        
        document.getElementById("review-mistakes").addEventListener("click", () => {
            alert("错题复习功能即将上线！");
        });
        
        // 设置相关按钮
        document.getElementById("save-settings").addEventListener("click", () => {
            this.settings.dailyNewWords = parseInt(document.getElementById("daily-words-setting").value);
            this.settings.selectedLevels = [];
            if (document.getElementById("level1-checkbox").checked) this.settings.selectedLevels.push(1);
            if (document.getElementById("level2-checkbox").checked) this.settings.selectedLevels.push(2);
            if (document.getElementById("level3-checkbox").checked) this.settings.selectedLevels.push(3);
            
            this.settings.soundEnabled = document.getElementById("sound-toggle").checked;
            this.settings.animationEnabled = document.getElementById("animation-toggle").checked;
            
            this.saveUserData();
            this.updateDashboard();
            alert("设置已保存！");
        });
        
        // 数据管理按钮
        document.getElementById("export-data").addEventListener("click", () => {
            const dataStr = JSON.stringify({
                settings: this.settings,
                userData: this.userData
            }, null, 2);
            const dataUri = `data:application/json;charset=utf-8,${encodeURIComponent(dataStr)}`;
            const exportFileDefaultName = `cambridge-english-data-${new Date().toISOString().split("T")[0]}.json`;
            
            const linkElement = document.createElement("a");
            linkElement.setAttribute("href", dataUri);
            linkElement.setAttribute("download", exportFileDefaultName);
            linkElement.click();
        });
        
        document.getElementById("import-data").addEventListener("click", () => {
            const input = document.createElement("input");
            input.type = "file";
            input.accept = ".json";
            
            input.onchange = e => {
                const file = e.target.files[0];
                const reader = new FileReader();
                reader.readAsText(file, "UTF-8");
                
                reader.onload = readerEvent => {
                    try {
                        const content = readerEvent.target.result;
                        const importedData = JSON.parse(content);
                        
                        this.settings = importedData.settings || this.settings;
                        this.userData = importedData.userData || this.userData;
                        
                        this.saveUserData();
                        this.updateDashboard();
                        alert("数据导入成功！");
                    } catch (error) {
                        alert("数据导入失败：" + error.message);
                    }
                };
            };
            
            input.click();
        });
        
        document.getElementById("clear-data").addEventListener("click", () => {
            if (confirm("确定要清空所有学习数据吗？此操作不可恢复！")) {
                localStorage.removeItem("cambridgeEnglishUserData");
                localStorage.removeItem("cambridgeEnglishSettings");
                localStorage.removeItem("firstUseCompleted");
                
                this.resetUserData();
                this.saveUserData();
                this.updateDashboard();
                
                // 重新显示首次使用弹窗
                setTimeout(() => {
                    document.getElementById("onboarding-modal").style.display = "flex";
                    this.initDailyCountButtons();
                }, 100);
                
                alert("所有数据已清空！请重新设置每日学习数量。");
            }
        });
        
        // 关闭成就弹窗
        document.getElementById("close-achievement").addEventListener("click", () => {
            document.getElementById("achievement-modal").classList.add("hidden");
        });
        
        // 初始化设置表单
        setTimeout(() => {
            document.getElementById("daily-words-setting").value = this.settings.dailyNewWords;
            document.getElementById("level1-checkbox").checked = this.settings.selectedLevels.includes(1);
            document.getElementById("level2-checkbox").checked = this.settings.selectedLevels.includes(2);
            document.getElementById("level3-checkbox").checked = this.settings.selectedLevels.includes(3);
            document.getElementById("sound-toggle").checked = this.settings.soundEnabled;
            document.getElementById("animation-toggle").checked = this.settings.animationEnabled;
        }, 100);
    },
    
    // 翻转卡片
    flipCard() {
        const card = document.getElementById("word-card");
        card.classList.toggle("flipped");
    },
    
    // 显示当前考题
    showCurrentExamQuestion() {
        const currentQuestion = this.examState.questions[this.examState.currentQuestion];
        
        // 更新进度
        document.getElementById("exam-progress-text").textContent = 
            `第 ${this.examState.currentQuestion + 1}/${this.examState.questions.length} 题`;
        
        // 更新题目
        document.getElementById("exam-question").textContent = currentQuestion.question;
        
        // 更新选项
        const optionsContainer = document.getElementById("exam-options");
        optionsContainer.innerHTML = "";
        
        if (currentQuestion.type === "spelling") {
            // 拼写题
            const input = document.createElement("input");
            input.type = "text";
            input.className = "spelling-input";
            input.placeholder = "请输入单词（大小写不敏感）";
            input.value = this.examState.answers[this.examState.currentQuestion] || "";
            
            input.addEventListener("input", (e) => {
                this.examState.answers[this.examState.currentQuestion] = e.target.value;
            });
            
            optionsContainer.appendChild(input);
        } else {
            // 选择题
            currentQuestion.options.forEach((option, index) => {
                const btn = document.createElement("button");
                btn.className = "option-btn";
                btn.textContent = option;
                
                // 如果已有答案，标记选中状态
                if (this.examState.answers[this.examState.currentQuestion] === option) {
                    btn.classList.add("selected");
                }
                
                btn.addEventListener("click", () => {
                    // 清除其他选项的选中状态
                    document.querySelectorAll(".option-btn").forEach(b => {
                        b.classList.remove("selected");
                    });
                    
                    // 标记当前选项为选中
                    btn.classList.add("selected");
                    
                    // 保存答案
                    this.examState.answers[this.examState.currentQuestion] = option;
                });
                
                optionsContainer.appendChild(btn);
            });
        }
    },
    
    // 启动考试计时器
    startExamTimer() {
        // 清除之前的计时器
        if (this.examState.timerInterval) {
            clearInterval(this.examState.timerInterval);
        }
        
        // 更新计时器显示
        const updateTimer = () => {
            const now = new Date();
            const diff = Math.floor((now - this.examState.startTime) / 1000);
            
            const minutes = Math.floor(diff / 60).toString().padStart(2, "0");
            const seconds = (diff % 60).toString().padStart(2, "0");
            
            document.getElementById("exam-timer").textContent = `${minutes}:${seconds}`;
        };
        
        // 立即更新一次
        updateTimer();
        
        // 每秒更新一次
        this.examState.timerInterval = setInterval(updateTimer, 1000);
    },
    
    // 提交试卷
    submitExam() {
        // 停止计时器
        if (this.examState.timerInterval) {
            clearInterval(this.examState.timerInterval);
        }
        
        // 计算得分
        let score = 0;
        const mistakes = [];
        
        this.examState.questions.forEach((question, index) => {
            const userAnswer = this.examState.answers[index] || "";
            
            let isCorrect = false;
            
            if (question.type === "spelling") {
                // 拼写题不区分大小写
                isCorrect = userAnswer.trim().toLowerCase() === question.correctAnswer.toLowerCase();
            } else {
                // 选择题
                isCorrect = userAnswer === question.correctAnswer;
            }
            
            if (isCorrect) {
                score++;
            } else {
                mistakes.push({
                    question: question,
                    userAnswer: userAnswer,
                    correctAnswer: question.correctAnswer
                });
            }
        });
        
        // 保存考试记录
        this.userData.examRecords.push({
            date: new Date().toISOString(),
            score: score,
            total: this.examState.questions.length,
            mistakes: mistakes.length,
            duration: Math.floor((new Date() - this.examState.startTime) / 1000)
        });
        
        this.saveUserData();
        
        // 显示考试结果
        document.getElementById("exam-container").classList.add("hidden");
        document.getElementById("exam-result").classList.remove("hidden");
        
        document.getElementById("final-score").textContent = score;
        document.getElementById("total-questions").textContent = this.examState.questions.length;
        
        // 显示错题详情
        const resultDetails = document.getElementById("result-details");
        resultDetails.innerHTML = "";
        
        if (mistakes.length > 0) {
            const mistakesTitle = document.createElement("h4");
            mistakesTitle.textContent = `错题 (${mistakes.length}道)`;
            resultDetails.appendChild(mistakesTitle);
            
            mistakes.forEach(mistake => {
                const mistakeItem = document.createElement("div");
                mistakeItem.className = "mistake-item";
                
                mistakeItem.innerHTML = `
                    <div><strong>题目：</strong>${mistake.question.question}</div>
                    <div><strong>你的答案：</strong>${mistake.userAnswer || "未作答"}</div>
                    <div><strong>正确答案：</strong>${mistake.correctAnswer}</div>
                `;
                
                resultDetails.appendChild(mistakeItem);
            });
        } else {
            resultDetails.innerHTML = "<p>恭喜！全部答对了！🎉</p>";
            
            // 解锁成就
            this.unlockAchievement("perfect_score");
        }
        
        // 更新统计数据
        this.updateDashboard();
    }
};

// 辅助函数：生成UUID
function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// 页面加载完成后初始化应用
document.addEventListener("DOMContentLoaded", () => {
    appState.init();
});

// 兜底：确保按钮事件生效（防止DOM加载异常）
window.onload = function() {
    const modal = document.getElementById("onboarding-modal");
    if (modal.style.display === "flex") {
        appState.initDailyCountButtons();
    }
};