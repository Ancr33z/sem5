#include <windows.h>
#include <iostream>
#include <string>

int main()
{
    // --- общая подготовка структур ---
    STARTUPINFO si1{}, si2{};
    PROCESS_INFORMATION pi1{}, pi2{};

    si1.cb = sizeof(si1);
    si2.cb = sizeof(si2);

    // Путь к exe (ОДИН раз, без аргументов!)
    std::wstring appPath =
        L"C:\\Users\\nikit\\OneDrive\\Desktop\\Уник\\OS\\РешениеЛаб\\Lab7\\x64\\Debug\\Lab-07x.exe";

    // Командные строки (путь + аргумент)
    // Важно: для CreateProcess строка должна быть изменяемой,
    // поэтому используем std::wstring и берём &cmd[0].
    std::wstring cmdLine1 = L"\"";
    cmdLine1 += appPath;
    cmdLine1 += L"\" 60";     // первый процесс – 60 секунд

    std::wstring cmdLine2 = L"\"";
    cmdLine2 += appPath;
    cmdLine2 += L"\" 120";    // второй процесс – 120 секунд

    // --- первый дочерний процесс ---
    if (!CreateProcessW(
        appPath.c_str(),           // lpApplicationName – только путь к exe
        &cmdLine1[0],              // lpCommandLine    – ПОЛНАЯ командная строка
        nullptr,
        nullptr,
        FALSE,
        0,
        nullptr,
        nullptr,
        &si1,
        &pi1))
    {
        std::cerr << "Не удалось создать первый дочерний процесс! Код: "
            << GetLastError() << std::endl;
        return 1;
    }

    // --- второй дочерний процесс ---
    if (!CreateProcessW(
        appPath.c_str(),
        &cmdLine2[0],
        nullptr,
        nullptr,
        FALSE,
        0,
        nullptr,
        nullptr,
        &si2,
        &pi2))
    {
        std::cerr << "Не удалось создать второй дочерний процесс! Код: "
            << GetLastError() << std::endl;
        return 1;
    }

    // Ждём оба процесса
    WaitForSingleObject(pi1.hProcess, INFINITE);
    WaitForSingleObject(pi2.hProcess, INFINITE);

    CloseHandle(pi1.hProcess);
    CloseHandle(pi1.hThread);
    CloseHandle(pi2.hProcess);
    CloseHandle(pi2.hThread);

    std::cout << "Оба дочерних процесса завершены." << std::endl;
    return 0;
}
