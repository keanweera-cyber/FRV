/* ============================================
   FRV Aptitude Test - Main Application
   ============================================ */

/**
 * Main application controller
 */
class FRVApp {
    constructor() {
        this.currentPage = 'home';
        this.allQuestions = [];
        this.init();
    }

    /**
     * Initialize application
     */
    async init() {
        console.log('Initializing FRV Study Hub...');
        
        // Load questions
        await this.loadQuestions();

        // Set up event listeners
        this.setupEventListeners();

        // Update home page stats
        this.updateHomeStats();

        console.log('FRV Study Hub initialized successfully');
    }

    /**
     * Load questions from JSON file
     */
    async loadQuestions() {
        try {
            const response = await fetch('data/questions.json');
            const data = await response.json();
            this.allQuestions = data.questions;
            console.log(`Loaded ${this.allQuestions.length} questions`);
        } catch (error) {
            console.error('Error loading questions:', error);
            // Fallback to empty array
            this.allQuestions = [];
        }
    }

    /**
     * Set up all event listeners
     */
    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-link').forEach(btn => {
            btn.addEventListener('click', (e) => this.navigateTo(e.target.dataset.page));
        });

        // Home page
        document.getElementById('start-quiz-btn')?.addEventListener('click', () => this.navigateTo('quiz'));
        document.getElementById('view-stats-btn')?.addEventListener('click', () => this.navigateTo('progress'));

        // Quiz mode selection
        document.querySelectorAll('[data-difficulty]').forEach(btn => {
            btn.addEventListener('click', (e) => this.selectDifficulty(e.target.dataset.difficulty));
        });

        // Timed mode checkbox
        const timedModeCheckbox = document.getElementById('timed-mode');
        const timeLimitGroup = document.getElementById('time-limit-group');
        timedModeCheckbox?.addEventListener('change', () => {
            timeLimitGroup?.classList.toggle('active', timedModeCheckbox.checked);
        });

        // Quiz navigation
        document.getElementById('prev-btn')?.addEventListener('click', () => this.previousQuestion());
        document.getElementById('next-btn')?.addEventListener('click', () => this.nextQuestion());
        document.getElementById('submit-btn')?.addEventListener('click', () => this.submitQuiz());

        // Results actions
        document.getElementById('review-btn')?.addEventListener('click', () => this.reviewAnswers());
        document.getElementById('retake-btn')?.addEventListener('click', () => this.navigateTo('quiz'));
        document.getElementById('home-btn')?.addEventListener('click', () => this.navigateTo('home'));

        // Progress page
        document.getElementById('clear-progress-btn')?.addEventListener('click', () => this.clearProgress());
    }

    /**
     * Navigate to specific page
     * @param {string} page - Page name
     */
    navigateTo(page) {
        // Update active nav link
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.toggle('active', link.dataset.page === page);
        });

        // Hide all pages
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));

        // Show selected page
        document.getElementById(`${page}-page`)?.classList.add('active');

        this.currentPage = page;

        // Handle page-specific setup
        if (page === 'quiz') {
            this.setupQuizPage();
        } else if (page === 'progress') {
            this.updateProgressPage();
        } else if (page === 'home') {
            this.updateHomeStats();
        }
    }

    /**
     * Select difficulty level
     * @param {string} difficulty - Difficulty level
     */
    selectDifficulty(difficulty) {
        // Update button states
        document.querySelectorAll('[data-difficulty]').forEach(btn => {
            btn.classList.toggle('selected', btn.dataset.difficulty === difficulty);
        });

        // Get question count
        const questionCounts = { easy: 10, medium: 15, hard: 20 };

        // Start quiz
        this.startQuiz(difficulty, questionCounts[difficulty]);
    }

    /**
     * Start quiz
     * @param {string} difficulty - Difficulty level
     * @param {number} count - Number of questions
     */
    startQuiz(difficulty, count) {
        // Hide mode selection, show quiz container
        document.getElementById('quiz-mode-select')?.classList.add('hidden');
        document.getElementById('quiz-container')?.classList.remove('hidden');

        // Get questions
        const questions = Utils.getQuestionsByDifficulty(
            this.allQuestions,
            difficulty,
            count
        );

        // Get timed mode setting
        const timedMode = document.getElementById('timed-mode')?.checked || false;
        const timeLimit = parseInt(document.getElementById('time-limit')?.value) || 15;

        // Initialize quiz engine
        quizEngine.initialize(questions, {
            difficulty,
            timedMode,
            timeLimit
        });

        // Show first question
        this.displayQuestion();

        // Start timer if timed mode
        if (timedMode) {
            quizEngine.startTimer(
                (time) => this.updateTimer(time),
                () => this.onTimeUp()
            );
        }

        // Update submit button visibility
        this.updateSubmitButton();
    }

    /**
     * Display current question
     */
    displayQuestion() {
        const question = quizEngine.getCurrentQuestion();
        if (!question) return;

        const totalQuestions = quizEngine.questions.length;
        const currentIndex = quizEngine.currentQuestionIndex + 1;

        // Update progress
        document.getElementById('current-question').textContent = `${currentIndex}/${totalQuestions}`;
        document.getElementById('progress-fill').style.width = `${quizEngine.getProgress()}%`;

        // Update question
        document.getElementById('question-text').textContent = question.question;
        document.getElementById('question-description').textContent = question.description || '';

        // Handle question image
        const imageContainer = document.getElementById('question-image');
        if (question.image_url) {
            imageContainer.innerHTML = `<img src="${question.image_url}" alt="Question image">`;
        } else {
            imageContainer.innerHTML = '📊 Visual question will be displayed here';
        }

        // Display options
        this.displayOptions(question);

        // Update button states
        document.getElementById('prev-btn').disabled = quizEngine.currentQuestionIndex === 0;
        document.getElementById('next-btn').disabled = quizEngine.currentQuestionIndex === totalQuestions - 1;

        // Scroll to top
        document.querySelector('.quiz-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    /**
     * Display answer options
     * @param {object} question - Current question
     */
    displayOptions(question) {
        const optionsGrid = document.getElementById('options-grid');
        optionsGrid.innerHTML = '';

        question.options.forEach(option => {
            const btn = document.createElement('button');
            btn.className = 'option-btn';
            btn.textContent = option;
            btn.dataset.option = option;

            // Check if this option was previously selected
            if (quizEngine.getCurrentAnswer() === option) {
                btn.classList.add('selected');
            }

            btn.addEventListener('click', () => this.selectOption(option));
            optionsGrid.appendChild(btn);
        });
    }

    /**
     * Select answer option
     * @param {string} option - Selected option
     */
    selectOption(option) {
        // Update UI
        document.querySelectorAll('.option-btn').forEach(btn => {
            btn.classList.toggle('selected', btn.dataset.option === option);
        });

        // Record answer
        quizEngine.recordAnswer(option);

        // Update submit button
        this.updateSubmitButton();
    }

    /**
     * Move to next question
     */
    nextQuestion() {
        if (quizEngine.nextQuestion()) {
            this.displayQuestion();
        }
    }

    /**
     * Move to previous question
     */
    previousQuestion() {
        if (quizEngine.previousQuestion()) {
            this.displayQuestion();
        }
    }

    /**
     * Update submit button visibility
     */
    updateSubmitButton() {
        const isLastQuestion = quizEngine.currentQuestionIndex === quizEngine.questions.length - 1;
        const allAnswered = quizEngine.getAnsweredCount() === quizEngine.questions.length;

        document.getElementById('next-btn').classList.toggle('hidden', isLastQuestion && allAnswered);
        document.getElementById('submit-btn').classList.toggle('hidden', !isLastQuestion || !quizEngine.canSubmit());
    }

    /**
     * Update timer display
     * @param {number} time - Time remaining in seconds
     */
    updateTimer(time) {
        const timerElement = document.getElementById('timer');
        timerElement.textContent = Utils.formatTime(time);

        // Update color based on time
        timerElement.classList.remove('warning', 'danger');
        if (quizEngine.isTimeCritical()) {
            timerElement.classList.add('danger');
        } else if (quizEngine.isTimeLow()) {
            timerElement.classList.add('warning');
        }
    }

    /**
     * Handle time running out
     */
    onTimeUp() {
        alert('Time is up! Quiz will be submitted.');
        this.submitQuiz();
    }

    /**
     * Submit quiz
     */
    submitQuiz() {
        // Get results
        const results = quizEngine.submitQuiz();

        // Record in progress tracker
        progressTracker.recordQuiz({
            difficulty: quizEngine.difficulty,
            totalQuestions: results.totalQuestions,
            correctAnswers: results.correctAnswers,
            incorrectAnswers: results.incorrectAnswers,
            score: results.score,
            timeTaken: results.timeTaken,
            answers: results.answers
        });

        // Display results
        this.displayResults(results);
    }

    /**
     * Display results page
     * @param {object} results - Quiz results
     */
    displayResults(results) {
        // Hide quiz container
        document.getElementById('quiz-container')?.classList.add('hidden');

        // Show results page
        document.getElementById('quiz-page')?.classList.add('hidden');
        document.getElementById('results-page')?.classList.remove('hidden');
        this.currentPage = 'results';

        // Update results display
        document.getElementById('final-score').textContent = results.score;
        document.getElementById('score-message').textContent = Utils.getPerformanceMessage(results.score);

        document.getElementById('correct-count').textContent = results.correctAnswers;
        document.getElementById('incorrect-count').textContent = results.incorrectAnswers;
        document.getElementById('time-taken').textContent = Utils.formatTime(results.timeTaken);

        // Display answer breakdown
        this.displayResultsDetail(results);
    }

    /**
     * Display detailed results
     * @param {object} results - Quiz results
     */
    displayResultsDetail(results) {
        const detailContainer = document.getElementById('results-detail');
        detailContainer.innerHTML = '';

        const heading = document.createElement('h3');
        heading.textContent = 'Answer Breakdown';
        heading.style.marginBottom = '1rem';
        detailContainer.appendChild(heading);

        results.answers.forEach((answer, index) => {
            const item = document.createElement('div');
            item.className = `result-item ${answer.isCorrect ? 'correct' : 'incorrect'}`;

            const header = document.createElement('div');
            header.className = 'result-item-header';
            header.textContent = `Q${index + 1}: ${answer.isCorrect ? '✓ Correct' : '✗ Incorrect'}`;

            const explanation = document.createElement('div');
            explanation.className = 'result-explanation';
            explanation.innerHTML = `
                <strong>Your answer:</strong> ${answer.userAnswer || 'Not answered'}<br>
                <strong>Correct answer:</strong> ${answer.correctAnswer}<br>
                <strong>Explanation:</strong> ${answer.explanation}
            `;

            item.appendChild(header);
            item.appendChild(explanation);
            detailContainer.appendChild(item);
        });
    }

    /**
     * Review answers
     */
    reviewAnswers() {
        // This could be implemented to show a review page
        console.log('Reviewing answers...');
    }

    /**
     * Setup quiz page
     */
    setupQuizPage() {
        document.getElementById('quiz-page')?.classList.remove('hidden');
        document.getElementById('results-page')?.classList.add('hidden');
        document.getElementById('quiz-mode-select')?.classList.remove('hidden');
        document.getElementById('quiz-container')?.classList.add('hidden');

        // Reset difficulty button states
        document.querySelectorAll('[data-difficulty]').forEach(btn => {
            btn.classList.remove('selected');
        });
    }

    /**
     * Update home page statistics
     */
    updateHomeStats() {
        const stats = progressTracker.getOverallStats();

        document.getElementById('total-attempts').textContent = stats.totalAttempts;
        document.getElementById('avg-score').textContent = `${stats.averageScore}%`;
        document.getElementById('total-questions').textContent = stats.totalQuestions;
    }

    /**
     * Update progress page
     */
    updateProgressPage() {
        const summary = progressTracker.getPerformanceSummary();
        const diffStats = progressTracker.getDifficultyStats();
        const recentQuizzes = progressTracker.getRecentQuizzes(10);

        // Update difficulty breakdown
        const diffContainer = document.getElementById('difficulty-breakdown');
        diffContainer.innerHTML = '';

        for (const [difficulty, stats] of Object.entries(diffStats)) {
            if (stats.attempts === 0) continue;

            const item = document.createElement('div');
            item.className = 'difficulty-item';

            const label = document.createElement('div');
            label.className = 'difficulty-label';
            label.textContent = `${Utils.getDifficultyEmoji(difficulty)} ${difficulty.toUpperCase()}`;

            const barContainer = document.createElement('div');
            barContainer.className = 'difficulty-bar';

            const fill = document.createElement('div');
            fill.className = 'difficulty-fill';
            fill.style.width = `${stats.successRate}%`;
            fill.style.background = Utils.getDifficultyColor(difficulty);
            fill.textContent = `${stats.successRate}%`;

            barContainer.appendChild(fill);

            item.appendChild(label);
            item.appendChild(barContainer);
            diffContainer.appendChild(item);
        }

        // Update quiz history
        const historyContainer = document.getElementById('history-list');
        historyContainer.innerHTML = '';

        if (recentQuizzes.length === 0) {
            historyContainer.innerHTML = '<div class="empty-state">No quizzes yet. Start practicing!</div>';
        } else {
            recentQuizzes.forEach((quiz, index) => {
                const item = document.createElement('div');
                item.className = 'history-item';
                item.innerHTML = `
                    <div class="history-item-info">
                        ${Utils.getDifficultyEmoji(quiz.difficulty)} ${quiz.difficulty.toUpperCase()} - Q${quiz.totalQuestions}
                    </div>
                    <div class="history-item-score">
                        <strong>${quiz.score}%</strong> (${quiz.correctAnswers}/${quiz.totalQuestions})
                    </div>
                    <div class="history-item-date">
                        ${Utils.getRelativeTime(quiz.completedAt)}
                    </div>
                `;
                historyContainer.appendChild(item);
            });
        }
    }

    /**
     * Clear all progress
     */
    clearProgress() {
        if (progressTracker.clearAllProgress()) {
            this.updateProgressPage();
            this.updateHomeStats();
            Utils.showToast('Progress cleared successfully', 'success');
        }
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new FRVApp();
});

// Handle beforeunload to warn about unsaved progress
window.addEventListener('beforeunload', (e) => {
    if (quizEngine.isCompleted === false && quizEngine.questions.length > 0) {
        e.preventDefault();
        e.returnValue = '';
    }
});
