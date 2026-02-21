#include <windows.h>
#include <iostream>
#include <string>
#include <stdio.h>
#include <cstdlib>  // Для std::atoi

using namespace std;

// Имя пользователя для вывода букв (цикл по буквам)
const string userName = "User-43b1a8df";  // Используем ваше имя

// Функция потока
DWORD WINAPI Lab_04x(LPVOID param) {
    int iterations = *((int*)param);  // Количество итераций, переданных через аргументы
    int userNameLength = userName.length();

    for (int i = 1; i <= iterations; ++i) {
        // Получаем идентификаторы процесса и потока
        DWORD processId = GetCurrentProcessId();
        DWORD threadId = GetCurrentThreadId();

        // Циклически выводим буквы из имени пользователя
        char letter = userName[(i - 1) % userNameLength];

        // Выводим информацию
        printf("%d – %d – %d – %c\n", processId, threadId, i, letter);

        // Задержка 300-400 мс
        DWORD sleepTime = rand() % 101 + 300;  // Генерация случайной задержки
        Sleep(sleepTime);  // Если произойдёт ошибка при задержке, она игнорируется
    }

    return 0;  // Успешное завершение потока
}

int main(int argc, char* argv[]) {
    setlocale(LC_ALL, "RUS");
    // Параметры для итераций
    int iterations1 = 50;   // Количество итераций для первого дочернего потока
    int iterations2 = 125;  // Количество итераций для второго дочернего потока
    int iterationsMain = 100; // Количество итераций для главного потока

    HANDLE hThread1, hThread2;  // Хэндлы для дочерних потоков
    DWORD threadId1, threadId2;

    // Создаём первый дочерний поток
    hThread1 = CreateThread(
        NULL,        // Атрибуты безопасности по умолчанию
        0,           // Размер стека
        Lab_04x,     // Функция потока
        &iterations1, // Параметр (количество итераций)
        0,           // Флаги потока (0 — запускается немедленно)
        &threadId1   // Идентификатор потока
    );

    if (hThread1 == NULL) {
        cerr << "Ошибка создания первого потока: " << GetLastError() << endl;
        return 1;
    }

    // Создаём второй дочерний поток
    hThread2 = CreateThread(
        NULL,
        0,
        Lab_04x,
        &iterations2,
        0,
        &threadId2
    );

    if (hThread2 == NULL) {
        cerr << "Ошибка создания второго потока: " << GetLastError() << endl;
        return 1;
    }

    // Главный поток выполняет цикл аналогично дочерним потокам
    for (int i = 1; i <= iterationsMain; ++i) {
        // Получаем идентификаторы процесса и потока
        DWORD processId = GetCurrentProcessId();
        DWORD threadId = GetCurrentThreadId();

        // Выводим информацию
        char letter = userName[(i - 1) % userName.length()];
        printf("%d – %d – %d – %c\n", processId, threadId, i, letter);

        // Задержка 300-400 мс
        DWORD sleepTime = rand() % 101 + 300;  // Генерация случайной задержки
        Sleep(sleepTime);

        // Приостановка первого потока на 20-й итерации
        if (i == 20) {
            cout << "Главный поток приостанавливает первый поток на 20-й итерации." << endl;
            SuspendThread(hThread1);  // Приостановка первого потока
        }

        // Приостановка второго потока на 40-й итерации
        if (i == 40) {
            cout << "Главный поток приостанавливает второй поток на 40-й итерации." << endl;
            SuspendThread(hThread2);  // Приостановка второго потока
        }

        // Возобновление первого потока на 60-й итерации
        if (i == 60) {
            cout << "Главный поток возобновляет первый поток на 60-й итерации." << endl;

            ResumeThread(hThread1);  // Устанавливаем событие для возобновления первого потока
        }

        // Возобновление второго потока после завершения всех итераций
        if (i == iterationsMain) {
            ResumeThread(hThread2);  // Устанавливаем событие для возобновления первого потока
        }
    }

    // Ожидаем завершения всех потоков
    WaitForSingleObject(hThread1, INFINITE);
    WaitForSingleObject(hThread2, INFINITE);

    // Закрываем дескрипторы потоков
    CloseHandle(hThread1);
    CloseHandle(hThread2);

    return 0;
}
