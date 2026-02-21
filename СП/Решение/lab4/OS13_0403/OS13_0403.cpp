#define _CRT_SECURE_NO_WARNINGS
#include <iostream>
#include <Windows.h>
#include <string>
#include <sstream>
#include <cstdlib>
#include <ctime>   

#include "HT.h"

using namespace std;

// Глобальная функция для преобразования int в string
string intToString(int number) {
	stringstream convert;
	convert << number;
	return convert.str();
}

int main(int argc, char* argv[]) {
	// Инициализация генератора случайных чисел
	srand(time(NULL));

	if (argc != 2) {
		cout << "Usage: OS13_0403.exe <filename>" << endl;
		return 1;
	}

	// Имя файла HT-хранилища
	char* fileName = argv[1];
	HT::HTHANDLE* ht = nullptr;

	try {
		cout << "OS13_0403: Attempting to open HT-Storage in Client Mode..." << endl;

		// Открываем хранилище в режиме Клиента (false)
		ht = HT::Open(fileName, false);

		if (!ht) {
			cout << "Error opening HT-Storage: " << HT::GetLastError(NULL) << endl;
			return 2;
		}

		cout << "-- Open: SUCCESS. Connected to: " << ht->FileName << endl;

		// --- Основной цикл удаления ---
		while (true) {
			// Генерируем случайный ключ от 0 до 49
			int numberKey = rand() % 50;
			string key_str = intToString(numberKey);

			// Ключ должен быть нуль-терминирован, поэтому длина = длина строки + 1
			const char* c_key = key_str.c_str();
			int key_len = (int)key_str.length() + 1;

			// Создаем Element только с ключом (payload не нужен для удаления)
			HT::Element* element = new HT::Element((void*)c_key, key_len);

			cout << "Attempting to DELETE key: " << numberKey << " (Length: " << key_len << ")... ";

			// Вызов функции удаления
			if (HT::Delete(ht, element)) {
				cout << "SUCCESS." << endl;
			}
			else {
				// Ошибка может быть из-за того, что элемент уже удален
				cout << "FAILED. Reason: " << HT::GetLastError(ht) << endl;
			}

			// Очистка памяти и пауза
			delete element;
			Sleep(500); // Пауза 0.5 секунды
		}
	}
	catch (const exception& e) {
		cerr << "Critical Error: " << e.what() << endl;
		if (ht) HT::Close(ht);
		return 3;
	}

	// Этот код недостижим, так как цикл while(true)
	// В реальном приложении здесь было бы закрытие
	if (ht) HT::Close(ht);
	return 0;
}