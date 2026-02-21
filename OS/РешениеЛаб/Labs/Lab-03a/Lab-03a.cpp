#include <windows.h>
#include <iostream>
#include <tchar.h>

using namespace std;

int main() {
    STARTUPINFO si[3];
    PROCESS_INFORMATION pi[3];

    // Указание полного пути с кавычками для работы с путями, содержащими пробелы
    TCHAR cmdLineForFirst[] = _T("C:\\Lab-03х.exe");
    TCHAR cmdLineForSecond[] = _T("C:\\Lab-03х.exe 5");
    TCHAR appName[] = _T("C:\\Lab-03х.exe");
    TCHAR argsForThird[] = _T(" 5");

    // Проверка наличия файла
    if (GetFileAttributes(cmdLineForFirst) == INVALID_FILE_ATTRIBUTES) {
        cout << "File not found: " << cmdLineForFirst << endl;
        return 1;
    }

    // Инициализация структуры для всех процессов
    for (int i = 0; i < 3; i++) {
        ZeroMemory(&si[i], sizeof(si[i]));
        si[i].cb = sizeof(si[i]);
        ZeroMemory(&pi[i], sizeof(pi[i]));
    }

    BOOL success[3];

    // Создание первого процесса
    cout << "Creating process 1 (ONLY first parameter)..." << endl;
    success[0] = CreateProcess(
        cmdLineForFirst,                    // Путь к исполняемому файлу
        NULL,         // Строка командной строки
        NULL, NULL, FALSE, 0, NULL, NULL, &si[0], &pi[0]
    );
    Sleep(1000);

    if (success[0]) {
        // Ожидание завершения первого процесса
        WaitForSingleObject(pi[0].hProcess, INFINITE);
    }

    // Создание второго процесса
    cout << "Creating process 2 (ONLY second parameter)..." << endl;
    success[1] = CreateProcess(
        NULL,                    // Путь к исполняемому файлу
        cmdLineForSecond,        // Строка командной строки с аргументами
        NULL, NULL, FALSE, 0, NULL, NULL, &si[1], &pi[1]
    );
    Sleep(1000);

    if (success[1]) {
        // Ожидание завершения второго процесса
        WaitForSingleObject(pi[1].hProcess, INFINITE);
    }

    // Создание третьего процесса
    cout << "Creating process 3 (app name in 1st, args in 2nd)..." << endl;
    success[2] = CreateProcess(
        appName,                 // Путь к исполняемому файлу
        argsForThird,            // Аргументы
        NULL, NULL, FALSE, 0, NULL, NULL, &si[2], &pi[2]
    );

    if (success[2]) {
        // Ожидание завершения третьего процесса
        WaitForSingleObject(pi[2].hProcess, INFINITE);
    }

    // Вывод результатов создания процессов
    cout << "\n=== Process Creation Results ===" << endl;
    for (int i = 0; i < 3; i++) {
        if (success[i]) {
            cout << "Process " << (i + 1) << " created successfully. PID: " << pi[i].dwProcessId << endl;
        }
        else {
            cout << "Failed to create process " << (i + 1) << ". Error: " << GetLastError() << endl;
        }
    }

    // Закрытие дескрипторов процессов
    for (int i = 0; i < 3; i++) {
        if (success[i]) {
            CloseHandle(pi[i].hProcess);
            CloseHandle(pi[i].hThread);
        }
    }

    return 0;
}
