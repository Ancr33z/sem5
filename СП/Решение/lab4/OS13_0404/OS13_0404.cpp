#define _CRT_SECURE_NO_WARNINGS
#include <iostream>
#include <Windows.h>
#include <string>
#include <sstream>
#include <cstdlib> 
#include <ctime>   
#include "HT.h" 

using namespace std;

// --- Вспомогательные функции (как в вашем примере) ---

string intToString(int number) {
    stringstream convert;
    convert << number;
    return convert.str();
}

int charToInt(const char* str) {
    if (!str || *str == '\0') return 0;
    // Используем стандартный atoi, так как payload нуль-терминирован
    return atoi(str);
}

string incrementPayload(const char* str) {
    int oldNumberPayload = charToInt(str);
    int newNumberPayload = oldNumberPayload + 1;
    string newPayload = intToString(newNumberPayload);
    return newPayload;
}

// --- Главная программа ---

int main(int argc, char* argv[]) {
    // Инициализация генератора случайных чисел
    srand(time(NULL));

    if (argc != 2) {
        cout << "Usage: OS13_0404.exe <filename>" << endl;
        return 1;
    }

    char* fileName = argv[1];
    HT::HTHANDLE* ht = nullptr;

    try {
        cout << "OS13_0404: Attempting to open HT-Storage in Client Mode..." << endl;

        // Открываем хранилище в режиме Клиента (false)
        ht = HT::Open(fileName, false);

        if (!ht) {
            cout << "Error opening HT-Storage: " << HT::GetLastError(NULL) << endl;
            return 2;
        }

        cout << "-- Open: SUCCESS. Connected to: " << ht->FileName << endl;

        // --- Основной цикл инкремента ---
        while (true) {

            // Генерируем случайный ключ от 0 до 49
            int numberKey = rand() % 50;
            string key_str = intToString(numberKey);

            const char* c_key = key_str.c_str();
            int key_len = (int)key_str.length() + 1;

            // Создаем Element для поиска
            HT::Element* searchElement = new HT::Element((void*)c_key, key_len);

            // =========================================================
            // !!! АТОМАРНАЯ СЕКЦИЯ: Захватываем мьютекс !!!
            // =========================================================
            DWORD waitResult = WaitForSingleObject(ht->mutex, INFINITE);
            if (waitResult != WAIT_OBJECT_0) {
                cout << "CRITICAL ERROR: Failed to acquire mutex." << endl;
                delete searchElement;
                continue;
            }

            // 1. GET (Внутри DLL не должен брать мьютекс, так как он уже взят)
            HT::Element* foundElement = HT::Get(ht, searchElement);

            if (foundElement)
            {
                // 2. Локальный инкремент
                string newPayload_str = incrementPayload((const char*)foundElement->payload);

                // 3. UPDATE (Внутри DLL не должен брать мьютекс)
                if (HT::Update(ht, foundElement, newPayload_str.c_str(), (int)newPayload_str.length() + 1))
                    cout << key_str << ": GET/UPDATE success. New value: " << newPayload_str << endl;
                else
                    cout << key_str << ": UPDATE failed. Reason: " << HT::GetLastError(ht) << endl;
            }
            else {
                cout << key_str << ": GET failed. Reason: " << HT::GetLastError(ht) << endl;
            }

            // Освобождение найденного элемента (если он был создан в Get)
            if (foundElement) delete foundElement;

            // =========================================================
            // !!! АТОМАРНАЯ СЕКЦИЯ: Освобождаем мьютекс !!!
            // =========================================================
            ReleaseMutex(ht->mutex);

            delete searchElement;
            Sleep(500);
        }
    }
    catch (const exception& e) {
        cerr << "Critical Error: " << e.what() << endl;
        if (ht) HT::Close(ht);
        return 3;
    }

    if (ht) HT::Close(ht);
    return 0;
}