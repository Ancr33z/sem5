#include <windows.h>
#include <iostream>
#include <string>
#include <stdio.h>
#include <cstdlib>  // Для std::atoi

using namespace std;

// Имя пользователя для вывода букв (цикл по буквам)
const string userName = "User-43b1a8df";  // Используем ваше имя

// Функция потока с обработкой ошибок и корректной очисткой ресурсов
DWORD WINAPI Lab_04x(LPVOID param) {
    int iterations = *((int*)param);  // Количество итераций, переданных через аргументы
    int userNameLength = userName.length();

    // Проверка, что количество итераций корректно
    if (iterations <= 0) {
        cerr << "Ошибка: Количество итераций должно быть положительным числом!" << endl;
        return 1;  // Возвращаем код ошибки
    }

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
        // Но можно добавить обработку ошибок, если нужно.
    }

    return 0;  // Успешное завершение потока
}



//int main(int argc, char* argv[]) {
//    if (argc < 2) {
//        cout << "Ошибка: не указан аргумент с количеством итераций!" << endl;
//        return 1;
//    }
//
//    // Преобразуем второй аргумент командной строки в целое число (количество итераций)
//    int iterations = std::atoi(argv[1]);
//
//    if (iterations <= 0) {
//        cout << "Ошибка: количество итераций должно быть положительным числом!" << endl;
//        return 1;
//    }
//
//    HANDLE hThread;  // Хэндл потока
//    DWORD threadId;
//
//    // Создаём поток
//    hThread = CreateThread(
//        NULL,        // Атрибуты безопасности по умолчанию
//        0,           // Размер стека
//        Lab_04x,      // Функция потока
//        &iterations, // Параметр (количество итераций)
//        0,           // Флаги потока (0 — запускается немедленно)
//        &threadId    // Идентификатор потока
//    );
//
//    if (hThread == NULL) {
//        cerr << "Ошибка создания потока: " << GetLastError() << endl;  // Больше информации об ошибке
//        return 1;
//    }
//
//    // Ожидаем завершения потока
//    DWORD waitResult = WaitForSingleObject(hThread, INFINITE);
//    if (waitResult != WAIT_OBJECT_0) {
//        cerr << "Ошибка ожидания завершения потока!" << endl;
//        CloseHandle(hThread);
//        return 1;
//    }
//
//    // Закрываем дескриптор потока
//    CloseHandle(hThread);
//
//    return 0;
//}
